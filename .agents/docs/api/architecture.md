# API Architecture (`apps/api`) — AI Context

> Expands the common [`.agents/AGENTS.md`](../../AGENTS.md) index and root
> [`AGENTS.md`](../../AGENTS.md). Guidance traces to ADRs and is checked against `apps/api/src/`.
> The API was brought into the monorepo as-is (former ADR-0014, rejected); contracts come from
> `@base/contracts`.

## Code layout

The API is a **Fastify 5** server with strict TypeScript (`"type": "module`), validated with
**Zod 4** via `@fastify/type-provider-zod`.

```
apps/api/
├── src/
│   ├── app/
│   │   ├── build-app.ts   # composition root (buildApp) + GET /health|ready|/
│   │   ├── server.ts      # entry point (loadEnv + buildApp + listen)
│   │   └── index.ts       # barrel (buildApp, AppInstance)
│   ├── config/
│   │   ├── env.ts         # environment Zod schema (envSchema) + loadEnv/getEnv
│   │   ├── logger.ts      # pino + redact paths (authorization, cookie, token, secret, …)
│   │   └── index.ts       # barrel
│   ├── plugins/
│   │   ├── cookie|cors|error-handler|helmet|jwt|prisma|rate-limit|redis|swagger.ts
│   │   └── index.ts       # barrel (init*)
│   ├── modules/
│   │   ├── auth/          # authentication, organized by flow where there is sufficient cohesion
│   │   │   ├── challenge/ # Redis verification and password-reset codes
│   │   │   ├── password-reset/ # password recovery routes and service
│   │   │   ├── verification/   # authenticated email verification routes
│   │   │   ├── login/     # password login and service tests
│   │   │   ├── google/    # Google login, token verification, and tests
│   │   │   ├── session/   # session, refresh/logout, persistence, and tests
│   │   │   ├── profile/   # authenticated profile lookup
│   │   │   ├── auth.route.ts / auth.controller.ts / auth.schema.ts / auth.guard.ts
│   │   │   └── index.ts   # public module entry point
│   │   ├── users/         # routes/schemas/service/controller/repository
│   │   └── index.ts       # barrel (initUsersRoutes, initAuthRoutes)
│   └── shared/
│       ├── email/         # shared email delivery and Mailgun provider
│       ├── errors/        # AppError + subclasses + isAppError + ErrorHandler
│       ├── http/          # HTTP_CODE + HttpCode
│       ├── utils/         # getPackageVersion
│       └── index.ts       # barrel
└── prisma/                # schema.prisma + migrations + seed + seed.test.ts (colocated test)
```

Vitest tests live beside the code in `src/`. Flow tests live in that flow's folder; integration
tests spanning multiple flows may live at the module root (for example, `modules/auth/auth.test.ts`).

## Composition root (`buildApp`)

`src/app/build-app.ts` exports `buildApp(): FastifyInstance` (and `type AppInstance`). It mounts,
in order: error-handler → helmet → cors → cookie → jwt → prisma → redis → rate-limit; then
registers modules under the **`/api/v1`** prefix (scoped `app.register` — routes declare relative
paths such as `/auth/login`, `/users/register`), and finally Swagger. It defines three
infrastructure routes:

- `GET /health` → `{ status: "ok" }` (liveness, no dependencies).
- `GET /ready` → `{ status, checks: { database, cache } }` — `200` when connected, `503` when
  degraded (readiness).
- `GET /` → `{ name, version, env }` (`name` = `Giro API`).

## Layers

Each module separates responsibilities, following the same approach as mobile:

| Layer | Responsibility | Forbidden |
|---|---|---|
| `*.route.ts` | Register routes (`.route(...)`) and apply `preHandler`/guards | Business logic |
| `*.schema.ts` | Zod input/response schemas | — |
| `*.controller.ts` | HTTP handlers: extract input, call flow service, respond/set cookie | Domain rules |
| `*.service.ts` | Business rules and flow orchestration (argon2, token rotation) | Import UI/HTTP components |
| `*.repository.ts` | Data access through Prisma | — |
| `*.guard.ts` | Authentication check (`preHandler`) | — |

Dependency direction: `route → controller → flow service → repository` (schemas/guards are consulted
at the HTTP boundary). A module route may register multiple flows; each service stays beside its
flow when that helps locate a cohesive capability. `src/shared` never imports from modules.

### Choosing module organization

A module folder represents a product domain; subfolders represent cohesive capabilities within
that domain, not global technical layers. Start with files at the module level while there are few
and easy to find. When distinct flows have their own implementations and tests — for example,
password login, Google login, and session lifecycle — group each flow in a subfolder and keep its
layers close (`service`, `repository`, and tests when present).

Keep module-level elements shared between flows and common HTTP composition at the module root,
such as shared schemas, guards, entry controllers/routes, and the public barrel. Do not create a
subfolder for every file or distant `services/`, `repositories/`, or `tests/` folders that split a
single flow across layers. Extract shared capability only when more than one flow actually uses it;
do not anticipate future splits.

## Infrastructure

- **Prisma 6 + PostgreSQL 16** (`app.prisma`, `app.dbStatus`). The plugin connects in try/catch and
  remains in **degraded mode** if unavailable.
- **Redis 7 (ioredis)** (`app.redis`, `app.cacheStatus`). Uses `lazyConnect`, degrades on failure,
  and backs production rate limiting (tests use an in-memory store).
- **JWT** (`@fastify/jwt`) with `JWT_ACCESS_SECRET`; access token in the `Authorization` header
  (15m).
- **Refresh token** — hybrid transport: httpOnly cookie (`refresh_token`) **or** body
  `{ refreshToken }`; PostgreSQL stores only the SHA-256 hash. Rotation is transactional and reuse
  detection revokes the token family. See [`flows.md`](./flows.md).
- **Errors** — `src/shared/errors/error-handler.ts` exposes `ErrorHandler` (central mapping for
  AppError/validation/429/401/503/500 → `{ code, message }`), registered through
  `setErrorHandler`/`setNotFoundHandler`.
- **Swagger/OpenAPI** at `/docs`, with `securityScheme` bearerAuth.

## Environments and configuration

Scripts and per-environment configuration are in [`stack.md`](./stack.md) and
[`secrets.md`](./secrets.md). Configuration is read from the environment and validated by
`envSchema` (`src/config/env.ts`), with cached `loadEnv`/`getEnv`; an invalid environment exits
with `process.exit(1)`.
