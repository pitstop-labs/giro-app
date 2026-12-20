# API Stack (`apps/api`)

> Full stack, key dependencies, and scripts. Sources: `apps/api/package.json`, `docker-compose.yml`,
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
| Cache / rate limit | **Redis 7** (`ioredis`) |
| Auth | `@fastify/jwt` + **Argon2** + refresh-token rotation |
| Docs | `@fastify/swagger` + `@fastify/swagger-ui` (`/docs`) |
| Package manager | npm (workspaces at `/`) |

## Key dependencies

`@fastify/cookie`, `@fastify/cors`, `@fastify/helmet`, `@fastify/jwt`, `@fastify/rate-limit`,
`@fastify/sensible`, `@fastify/swagger` (+ `-ui`), `@fastify/type-provider-zod`,
`@prisma/client`, `fastify`, `ioredis`, `zod`, `argon2`.

Dev: `@eslint/js`, `typescript-eslint`, `eslint`, `prettier`, `prisma`, `tsx`, `typescript`,
`vitest`, `pino-pretty`.

## Scripts (run inside `apps/api`)

`npm run dev` (tsx watch) · `npm run build` (compile and copy public assets to `dist`) · `npm start` (run `dist/app/server.js`) · `npm test` (vitest) ·
`npm run test:ci` (all Vitest tests) · `npm run test:watch` · `npm run lint` ·
`npm run type-check` · `npm run validate` (= lint → type-check → test) ·
`npm run prisma:generate|migrate|deploy|studio` · `npm run docker:up|down`.

From the root, `npm run prepare:api` starts Postgres/Redis in the background, waits for health
checks, and applies pending migrations. `npm run dev:api` runs this preparation automatically.

## CI (`test:ci`)

CI runs every file discovered by Vitest. The API job starts disposable Postgres and Redis services
and runs `prisma migrate deploy` before tests. Locally, integration tests (`auth`, `users`) require
Postgres/Redis via `npm run prepare:api` at the root (or `docker compose up -d` inside `apps/api`).

## Local infrastructure (Docker)

`docker-compose.yml` starts:

| Container | Image | Host port | DB |
|---|---|---|---|
| `base-postgres` | postgres:16-alpine | `127.0.0.1:5433` | `base` / `base_test` |
| `base-redis` | redis:7-alpine | `127.0.0.1:6380` | — (password via `REDIS_PASSWORD`) |

Test environment connection: `DATABASE_URL` points to `…@localhost:5433/base_test` and
`REDIS_URL` to `redis://:redis_password@localhost:6380` (defined in `vitest.config.ts`).

## Environments and variables

`NODE_ENV` (required), `PORT`, `HOST`, `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET` (min 32),
`JWT_REFRESH_SECRET` (min 32), `JWT_ACCESS_TTL` (15m), `JWT_REFRESH_TTL_DAYS` (7),
`AUTH_LOGIN_IDENTIFIER_MAX`, `AUTH_LOGIN_IDENTIFIER_WINDOW_MS`, `CORS_ORIGIN`,
`GOOGLE_OAUTH_CLIENT_IDS` (comma-separated OAuth client IDs accepted as ID-token audiences),
`SESSION_CLEANUP_CRON`, `LOG_LEVEL`. Google login returns 503 when no audience is configured;
password login remains available. Production requires an HTTPS origin and non-placeholder JWT
secrets. Public template: `.env.example`.

## E2E

Tests use `@fastify/inject`; the API does **not** listen on a port during `npm test`.
