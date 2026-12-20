# Giro API (`@base/api`)

Secure authentication API built with **Fastify 5**, **TypeScript**, **Prisma** (PostgreSQL), **Redis**, and **Argon2**.

Part of the Giro monorepo (workspace `@base/api`).

## Architecture

```
src/
├── app/
│   ├── build-app.ts     # App composition root
│   └── server.ts        # Entry point
├── config/
│   ├── env.ts           # Zod-validated environment config
│   └── logger.ts        # Pino logger config
├── plugins/
│   ├── cookie.ts        # @fastify/cookie (httpOnly, secure, sameSite:Lax)
│   ├── cors.ts          # @fastify/cors (allowlist)
│   ├── error-handler.ts # Global error → HTTP mapping
│   ├── helmet.ts        # @fastify/helmet
│   ├── jwt.ts           # @fastify/jwt
│   ├── prisma.ts        # Prisma client lifecycle
│   ├── rate-limit.ts    # @fastify/rate-limit (Redis in prod)
│   ├── redis.ts         # Redis client lifecycle
│   └── swagger.ts       # @fastify/swagger + swagger-ui
├── modules/
│   ├── auth/            # Login, refresh, logout, session management
│   │   ├── auth.controller.ts
│   │   ├── auth.guard.ts
│   │   ├── auth.route.ts
│   │   ├── auth.schema.ts
│   │   ├── auth.service.ts
│   │   └── session.repository.ts
│   └── users/           # Registration, change password
│       ├── users.controller.ts
│       ├── users.repository.ts
│       ├── users.route.ts
│       ├── users.schema.ts
│       └── users.service.ts
└── shared/
    ├── errors/app-error.ts      # Typed AppError hierarchy
    ├── errors/error-handler.ts  # ErrorHandler class ({ code, message } mapping)
    ├── http/codes.ts            # HTTP status constants
    └── utils/version.ts         # Package version reader
```

## Auth Model

| Token                           | Storage                                                                   | TTL    | Purpose            |
| ------------------------------- | ------------------------------------------------------------------------- | ------ | ------------------ |
| **Access Token** (JWT)          | `Authorization: Bearer` header (memory)                                   | 15 min | Stateless API auth |
| **Refresh Token** (opaque UUID) | `refresh_token` httpOnly cookie (web) OR `{ refreshToken }` body (native) | 7 days | SHA-256 hash stored; session rotation |

### Token Rotation

- Each refresh rotates both tokens in the same family
- Old refresh token is immediately revoked
- Only the SHA-256 hash of refresh tokens is stored in PostgreSQL. The migration hashes existing tokens before dropping the plaintext column.
- If a revoked token is reused: entire family is revoked (reuse detection)
- Logout clears the cookie and revokes the session
- Hybrid transport: `POST /api/v1/auth/refresh` accepts **either** the `refresh_token` cookie **or** the `{ refreshToken }` body (cookie takes precedence)
- Browser login/refresh return `{ accessToken, user }` and keep refresh tokens in the HttpOnly cookie. Native clients without an `Origin` header receive `{ accessToken, refreshToken, user }`.

## API Endpoints

### Auth

All module routes live under the `/api/v1` prefix (`POST /api/v1/auth/login`, ...).

| Method | Path                   | Auth           | Description                             |
| ------ | ---------------------- | -------------- | --------------------------------------- |
| `POST` | `/api/v1/auth/login`   | No             | Login with email + password             |
| `GET`  | `/api/v1/auth/me`      | Bearer         | Get current user profile                |
| `POST` | `/api/v1/auth/refresh` | Cookie OR body | Rotate refresh token (hybrid transport) |
| `POST` | `/api/v1/auth/logout`  | Cookie OR body | Revoke session                          |

### Users

| Method | Path                            | Auth   | Description          |
| ------ | ------------------------------- | ------ | -------------------- |
| `POST` | `/api/v1/users/register`        | No     | Register new account |
| `PUT`  | `/api/v1/users/change-password` | Bearer | Change password      |

### System

| Method | Path      | Description            |
| ------ | --------- | ---------------------- |
| `GET`  | `/health` | Liveness check         |
| `GET`  | `/ready`  | Readiness (DB + Redis) |
| `GET`  | `/`       | Service info + version |
| `GET`  | `/docs`   | Swagger UI             |

## Getting Started

### Prerequisites

- Node.js >= 22
- Docker (for PostgreSQL + Redis)

### First time

```bash
# from the monorepo root
npm install
cd apps/api
cp .env.example .env
# openssl rand -hex 32   # generate JWT_ACCESS_SECRET and JWT_REFRESH_SECRET
cd ../..
npm run prepare:api && npm run dev --workspace=@base/api
```

### Subsequent runs

```bash
npm run dev:api
```

### Migrations

```bash
npx prisma migrate dev   # apply pending migrations (dev)
npx prisma generate      # regenerate Prisma Client (after pulling changes)
npx prisma db push       # push schema without migrations (prototyping)
npx prisma studio        # visual DB explorer
```

API available at http://localhost:3000
Swagger docs at http://localhost:3000/docs

### Test user

Set `TEST_USER_EMAIL` and `TEST_USER_PASSWORD` in `apps/api/.env`, then run `npx prisma db seed`
from `apps/api`. The seed only accepts local `base` or `base_test` databases in development/test
mode, hashes the password with Argon2, and does not overwrite an existing account.

### Scripts

| Script                | Purpose                      |
| --------------------- | ---------------------------- |
| `npm run dev`         | Start with hot reload        |
| `npm run build`       | Compile TypeScript           |
| `npm test`            | Run tests                    |
| `npm run lint`        | Lint + auto-fix              |
| `npm run type-check`  | TypeScript check             |
| `npm run docker:up`   | Start and wait for Docker services |
| `npm run docker:down` | Stop Docker + remove volumes |

## Security

- Passwords hashed with **Argon2**
- Access tokens in `Authorization: Bearer` header (never in cookies/body)
- Refresh tokens in `httpOnly`, `Secure`, `SameSite=Lax` cookies (web) or sent in the request body (native, from SecureStore)
- Rate limiting per IP and normalized login identifier (Redis-backed in production)
- No user enumeration: login returns generic `INVALID_CREDENTIALS` for all failures
- Registration, login, password change, and recovery require 8–128 characters, including an uppercase letter, a number, and a special character.
- CORS with explicit origin allowlist (`credentials: true`)
- Production requires HTTPS `CORS_ORIGIN` and non-placeholder JWT secrets.
- Login infrastructure failures return a generic `503` without exposing provider details.
- Helmet security headers
- **Centralized** `ErrorHandler` class: every error is a `{ code, message }` envelope (AppError → HTTP)

## Environment Variables

| Variable               | Required | Default                 | Description                              |
| ---------------------- | -------- | ----------------------- | ---------------------------------------- |
| `NODE_ENV`             | Yes      | —                       | `development` / `production` / `test`    |
| `PORT`                 | No       | `3000`                  | HTTP server port                         |
| `HOST`                 | No       | `0.0.0.0`               | Bind address                             |
| `DATABASE_URL`         | Yes      | —                       | PostgreSQL connection string             |
| `REDIS_URL`            | Yes      | —                       | Redis connection string                  |
| `JWT_ACCESS_SECRET`    | Yes      | —                       | Access token signing key (min 32 chars)  |
| `JWT_REFRESH_SECRET`   | Yes      | —                       | Refresh token signing key (min 32 chars) |
| `JWT_ACCESS_TTL`       | No       | `15m`                   | Access token TTL                         |
| `JWT_REFRESH_TTL_DAYS` | No       | `7`                     | Refresh token TTL in days                |
| `AUTH_LOGIN_IDENTIFIER_MAX` | No | `5` | Attempts per normalized login identifier |
| `AUTH_LOGIN_IDENTIFIER_WINDOW_MS` | No | `900000` | Identifier rate-limit window in milliseconds |
| `CORS_ORIGIN`          | No       | `http://localhost:5173` | Allowed CORS origin                      |
| `LOG_LEVEL`            | No       | `info`                  | Pino log level                           |

## Tech Stack

- **Runtime**: Node.js 22 LTS
- **Framework**: Fastify 5
- **Language**: TypeScript 5 (strict mode)
- **Validation**: Zod 4
- **ORM**: Prisma 6 + PostgreSQL 16
- **Cache**: Redis 7 (ioredis)
- **Password**: Argon2
- **Testing**: Vitest + @fastify/inject
- **Docs**: @fastify/swagger + swagger-ui
