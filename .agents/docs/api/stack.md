# Stack da API (`apps/api`) — Contexto para IA

> Full stack, key dependencies and scripts. Source: `apps/api/package.json`, `docker-compose.yml`,
> `vitest.config.ts`. Verify versions against `apps/api/package.json`
> (see [`maintenance.md`](./maintenance.md)).

## Runtime and framework

| Area | Choice |
|---|---|
| Runtime | **Node.js ≥ 22** (package `"type": "module"`) |
| Framework | **Fastify 5** |
| Validation | **Zod 4** via `@fastify/type-provider-zod` |
| Language | **TypeScript** (strict) |
| ORM | **Prisma 6** + **PostgreSQL 16** |
| Cache / rate-limit | **Redis 7** (`ioredis`) |
| Auth | `@fastify/jwt` + **Argon2** + refresh-token rotation |
| Docs | `@fastify/swagger` + `@fastify/swagger-ui` (`/docs`) |
| Package manager | npm (workspaces em `/`) |

## Key dependencies

`@fastify/cookie`, `@fastify/cors`, `@fastify/helmet`, `@fastify/jwt`, `@fastify/rate-limit`,
`@fastify/sensible`, `@fastify/swagger`(+`-ui`), `@fastify/type-provider-zod`, `@prisma/client`,
`fastify`, `ioredis`, `zod`, `argon2`.

Dev: `@eslint/js`, `typescript-eslint`, `eslint`, `prettier`, `prisma`, `tsx`, `typescript`,
`vitest`, `pino-pretty`.

## Scripts (run inside `apps/api`)

`npm run dev` (tsx watch) · `npm run build` (tsc) · `npm start` · `npm test` (vitest) ·
`npm run test:ci` (todos os testes Vitest) · `npm run test:watch` · `npm run lint` ·
`npm run type-check` · `npm run validate` (= lint → type-check → test) ·
`npm run prisma:generate|migrate|deploy|studio` · `npm run docker:up|down`.

Na raiz, `npm run prepare:api` inicia Postgres/Redis em background, aguarda os health checks e
aplica migrations pendentes. `npm run dev:api` chama essa preparação automaticamente.

## CI (`test:ci`)

O CI roda todos os arquivos descobertos pelo Vitest. O job da API inicia Postgres e Redis
descartáveis e aplica `prisma migrate deploy` antes dos testes; localmente, os testes de
integração (`auth`, `users`) exigem Postgres/Redis via `npm run prepare:api` na raiz (ou
`docker compose up -d` dentro de `apps/api`).

## Infraestrutura local (Docker)

`docker-compose.yml` sobe:

| Container | Image | Porta host | DB |
|---|---|---|---|
| `base-postgres` | postgres:16-alpine | `127.0.0.1:5433` | `base` / `base_test` |
| `base-redis` | redis:7-alpine | `127.0.0.1:6380` | — (senha via `REDIS_PASSWORD`) |

Interface com o ambiente de teste: `DATABASE_URL` aponta para `…@localhost:5433/base_test` e
`REDIS_URL` para `redis://:redis_password@localhost:6380` (definidos em `vitest.config.ts`).

## Ambientes e variáveis

`NODE_ENV` (required), `PORT`, `HOST`, `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET` (min 32),
`JWT_REFRESH_SECRET` (min 32), `JWT_ACCESS_TTL` (15m), `JWT_REFRESH_TTL_DAYS` (7),
`AUTH_LOGIN_IDENTIFIER_MAX`, `AUTH_LOGIN_IDENTIFIER_WINDOW_MS`, `CORS_ORIGIN`,
`GOOGLE_OAUTH_CLIENT_IDS` (comma-separated OAuth client IDs accepted as ID-token audiences),
`SESSION_CLEANUP_CRON`, `LOG_LEVEL`. Google login returns 503 when no audience is configured;
password login remains available. Production requires HTTPS origin and non-placeholder JWT secrets.
Template público em `.env.example`.

## E2E

Uso de `@fastify/inject` nos testes; a API **não** sobe na porta durante `npm test`.
