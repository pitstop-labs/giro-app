# API App — Agent Instructions

This app lives in the monorepo at the repository root. **Read the root
[`AGENTS.md`](../../AGENTS.md) first** — it is the global entry point with the
source-of-truth hierarchy, architecture overview, code conventions and the AI directive.
Then consult the detailed guides in [`.agents/api/`](../../.agents/api/) (entry:
[`../../.agents/api/AGENTS.md`](../../.agents/api/AGENTS.md)).

This file only adds app-specific notes that apply inside `apps/api`.

## Identity

- Workspace name: `@base/api`. Brought into the monorepo as-is (former ADR-0014, now rejected —
  contracts come from `@base/contracts`, see `.agents/monorepo.md`).
- Swagger/docs at `/docs`; infra routes `GET /health`, `GET /ready`, `GET /`.

## Rules

- Fastify 5 + TypeScript strict, validated with Zod 4 via `@fastify/type-provider-zod`.
- Modules in `src/modules/<dominio>/` split as `route/schema/service/controller/repository`
  (+ guard); barrels `index.ts` per folder; named exports only.
- Env validation via zod schema in `src/config/env.ts`; secrets only from environment
  (`JWT_*_SECRET` min 32 chars), never in code.
- Local infra: `npm run docker:up` (Postgres `127.0.0.1:5433`, Redis `127.0.0.1:6380`).
  Tests live beside their source modules under `src/` and beside the Prisma seed under `prisma/`.
  The complete test suite, including the `auth`/`users` integration tests, runs with
  `npm run test:ci` and requires both PostgreSQL and Redis. Point test environment
  variables at disposable test services before running it. The tests may modify users
  and sessions, so do not target development or production data.
- After schema changes run `npm run prisma:generate`; keep `npm run validate` green before
  concluding (lint → type-check → tests).

See `.agents/api/limits.md` for the exhaustive list of forbidden patterns.
