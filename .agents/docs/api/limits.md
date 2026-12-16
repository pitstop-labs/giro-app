# API Limits and Anti-Patterns (`apps/api`)

> List of API-specific **forbidden** patterns. ADRs prevail in any conflict.

## Secrets and environment

- ❌ Commit `.env`, `.env.test`, `.env.production`, or real credentials.
- ❌ Put `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` in code; load them only from the environment.
- ❌ Put real values in `.env.example`; it must be a placeholder template.
- ❌ Hardcode production `DATABASE_URL`/`REDIS_URL` in source or tests.

## Logging

- ❌ Log login/refresh payloads, passwords, or raw authorization headers.
- ❌ Use `console.log`/`console.debug` for sensitive backend data; use pino redaction
  (`authorization`, `cookie`, `token`, `password`, `secret`).
- ❌ Use incomplete redaction that leaks `refresh_token`/`access_token` in logs.

## Architecture

- ❌ Put business logic in `*.route.ts` or `*.controller.ts` (it belongs in `*.service.ts`).
- ❌ Import modules from `shared`.
- ❌ Access the database outside `*.repository.ts` unless an established pattern requires it.
- ❌ Use `export default` (named exports only); add an `index.ts` barrel to folders that export files.
- ❌ Move code to `shared` for speculative reuse (promote only with at least two consumers or for
  cross-cutting infrastructure).

## Authentication / tokens

- ❌ Persist refresh tokens in plaintext; PostgreSQL stores only SHA-256 hashes and transport uses
  an httpOnly cookie on web or request body on native.
- ❌ Omit `authGuard` from routes that require authentication.
- ❌ Ignore reuse detection (family revocation) when implementing refresh.

## Infrastructure and tests

- ❌ Expect `npm test` to pass without `docker compose up` for integration tests (`auth`/`users`);
  smoke/unit tests (`test:ci`) do not require infrastructure.
- ❌ Skip generating the Prisma client (`prisma:generate`) after schema changes; type-check will fail.
- ❌ Point test `REDIS_URL` at the wrong port; use `redis://:redis_password@localhost:6380`.

## Workflow

- Keep `cd apps/api && npm run validate` green (lint → type-check → test) before completion.
- For architecture changes, propose a new ADR (see [`decisions.md`](../decisions.md)).
