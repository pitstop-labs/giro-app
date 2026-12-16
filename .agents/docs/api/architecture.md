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
│   │   ├── auth/          # autenticação, organizada por fluxo quando há coesão suficiente
│   │   │   ├── login/     # login por senha e seus testes de serviço
│   │   │   ├── google/    # login Google, verificação do token e testes
│   │   │   ├── session/   # sessão, refresh/logout, persistência e testes
│   │   │   ├── profile/   # consulta do perfil autenticado
│   │   │   ├── auth.route.ts / auth.controller.ts / auth.schema.ts / auth.guard.ts
│   │   │   └── index.ts   # entrada pública do módulo
│   │   ├── users/         # rotas/schemas/service/controller/repository
│   │   └── index.ts       # barrel (initUsersRoutes, initAuthRoutes)
│   └── shared/
│       ├── errors/        # AppError + subclasses + isAppError + ErrorHandler
│       ├── http/          # HTTP_CODE + HttpCode
│       ├── utils/         # getPackageVersion
│       └── index.ts       # barrel
└── prisma/                # schema.prisma + migrations + seed + seed.test.ts (teste colocalizado)

Os testes Vitest ficam junto ao código em `src/`. Testes de um fluxo ficam na pasta daquele fluxo; testes de integração que atravessam vários fluxos podem ficar na raiz do módulo (por exemplo, `modules/auth/auth.test.ts`).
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
| `*.controller.ts` | Handlers HTTP: extrair input, chamar o serviço do fluxo, responder (seta cookie) | Regras de domínio |
| `*.service.ts` | Regras de negócio e orquestração do fluxo (argon2, rotação de token) | Importar componentes/HTTP |
| `*.repository.ts` | Acesso a dados via Prisma | — |
| `*.guard.ts` | Verificação de autenticação (`preHandler`) | — |

Direção de dependência: `route → controller → serviço do fluxo → repository` (schemas/guard
consultados na borda HTTP). A rota do módulo pode registrar vários fluxos; cada serviço fica junto
do fluxo quando isso ajuda a localizar uma capacidade coesa. `src/shared` não importa de módulos.

### Como decidir a organização de um módulo

A pasta do módulo representa um domínio de produto; subpastas representam capacidades coesas desse
domínio, não camadas técnicas globais. Comece com os arquivos do módulo no mesmo nível enquanto
forem poucos e fáceis de localizar. Quando surgirem fluxos distintos com implementação e testes
próprios — por exemplo, login por senha, login Google e ciclo de sessão — agrupe cada fluxo em uma
subpasta e mantenha suas camadas próximas (`service`, `repository` e testes quando existirem).

Mantenha na raiz do módulo os pontos compartilhados entre fluxos e a composição HTTP comum, como
schemas compartilhados, guard, controller/rotas de entrada e barrel público. Não crie subpastas
para cada arquivo nem pastas `services/`, `repositories/` ou `tests/` que separem o mesmo fluxo em
camadas distantes. Extraia uma capacidade compartilhada apenas quando houver uso concreto por mais
de um fluxo; não antecipe futuras divisões.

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
