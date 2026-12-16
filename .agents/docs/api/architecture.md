# Arquitetura da API (`apps/api`) — Contexto para IA

> Deepens the common [`.agents/AGENTS.md`](../AGENTS.md) index and the root
> [AGENTS.md](../../AGENTS.md). Everything here traces to the ADRs and checks against the code in
> `apps/api/src/`. The API was brought into the monorepo as-is (former ADR-0014, rejected);
> contracts come from `@base/contracts`.

## Layout de código (como está construído)

A API é um servidor **Fastify 5** com TypeScript strict (`"type": "module"`), validado por
**Zod 4** via `@fastify/type-provider-zod`.

```
apps/api/
├── src/
│   ├── app/
│   │   ├── build-app.ts   # composition root (buildApp) + GET /health|ready|/
│   │   ├── server.ts      # entry point (loadEnv + buildApp + listen)
│   │   └── index.ts       # barrel (buildApp, AppInstance)
│   ├── config/
│   │   ├── env.ts         # schema zod do ambiente (envSchema) + loadEnv/getEnv
│   │   ├── logger.ts      # pino + redact paths (authorization, cookie, token, secret, …)
│   │   └── index.ts       # barrel
│   ├── plugins/
│   │   ├── cookie|cors|error-handler|helmet|jwt|prisma|rate-limit|redis|swagger.ts
│   │   └── index.ts       # barrel (init*)
│   ├── modules/
│   │   ├── auth/          # rotas/schemas/service/controller/repository + guard
│   │   ├── users/         # rotas/schemas/service/controller/repository
│   │   └── index.ts       # barrel (initUsersRoutes, initAuthRoutes)
│   └── shared/
│       ├── errors/        # AppError + subclasses + isAppError + ErrorHandler
│       ├── http/          # HTTP_CODE + HttpCode
│       ├── utils/         # getPackageVersion
│       └── index.ts       # barrel
└── prisma/                # schema.prisma + migrations + seed + seed.test.ts (teste colocalizado)

Os testes Vitest de cada domínio ficam junto ao código em `src/` (por exemplo, `modules/auth/*.test.ts`, `app/*.test.ts` e `shared/errors/*.test.ts`).
```

## Composition root (`buildApp`)

`src/app/build-app.ts` exporta `buildApp(): FastifyInstance` (e `type AppInstance`). Ele monta,
em ordem: error-handler → helmet → cors → cookie → jwt → prisma → redis → rate-limit,
depois registra os módulos sob o prefixo **`/api/v1`** (scoped `app.register` — as rotas declaram
paths relativos como `/auth/login`, `/users/register`) e por fim swagger. Define três rotas de
infra:

- `GET /health` → `{ status: "ok" }` (liveness, sem dependências).
- `GET /ready` → `{ status, checks: { database, cache } }` — `200` se conectado, `503` se
  degradado (readiness).
- `GET /` → `{ name, version, env }` (`name` = `Giro API`).

## Camadas

Seguindo o mesmo espírito do mobile, cada módulo separa responsabilidades:

| Camada | Responsabilidade | Proibido |
|---|---|---|
| `*.route.ts` | Registrar rotas (`.route(...)`) e aplicar `preHandler`/guards | Lógica de negócio |
| `*.schema.ts` | Schemas Zod de input/response | — |
| `*.controller.ts` | Handlers HTTP: extrair input, chamar service, responder (seta cookie) | Regras de domínio |
| `*.service.ts` | Regras de negócio e orquestração (argon2, rotação de token) | Importar componentes/HTTP |
| `*.repository.ts` | Acesso a dados via Prisma | — |
| `*.guard.ts` | Verificação de autenticação (`preHandler`) | — |

Direção de dependência nas rotas: `route → controller → service → repository` (schemas/guard
compartilhados). `src/shared` não importa de módulos.

## Infraestrutura

- **Prisma 6 + PostgreSQL 16** (`app.prisma`, `app.dbStatus`). Plugin conecta em try/catch e
  segue em **modo degradado** se indisponível.
- **Redis 7 (ioredis)** (`app.redis`, `app.cacheStatus`). `lazyConnect`, degradado em falha;
  usado pelo rate-limit em produção (teste usa store em memória).
- **JWT** (`@fastify/jwt`) com `JWT_ACCESS_SECRET`; access token no header `Authorization` (15m).
- **Refresh token** — transporte híbrido: cookie httpOnly (`refresh_token`) **ou** body
  `{ refreshToken }`; o PostgreSQL armazena somente o hash SHA-256. Rotação transacional e
  detecção de reuse (revoga a família). Ver `flows.md`.
- **Erros** — `src/shared/errors/error-handler.ts` expõe a classe `ErrorHandler` (mapeamento
  central AppError/validação/429/401/503/500 → `{ code, message }`), ligada pelo plugin
  `error-handler.ts` via `setErrorHandler`/`setNotFoundHandler`.
- **Swagger/OpenAPI** em `/docs`, `securityScheme` bearerAuth.

## Ambientes e configuração

Os scripts e a configuração por ambiente estão em [`stack.md`](./stack.md) e
[`secrets.md`](./secrets.md). A config é lida do ambiente e validada por `envSchema`
(`src/config/env.ts`), com `loadEnv`/`getEnv` cacheados; ambiente inválido → `process.exit(1)`.
