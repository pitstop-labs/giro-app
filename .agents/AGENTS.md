# AI Context — Entry Point

This folder is the single source of architectural and operational documentation for the
project. Read [the root `AGENTS.md`](../AGENTS.md) first — it is the global entry point with the
source-of-truth hierarchy, architecture overview and the AI directive.

Documentation is grouped by **scope**: **comum** (this folder), **por app**
(`docs/mobile/`, `docs/api/`). Every fact traces to the ADRs and to the code under `apps/*/src/`;
nothing is invented.

## Comum (este folder)

| File                                            | Content                                                                                             |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [`docs/monorepo.md`](./monorepo.md)             | Workspaces, scripts root, lockfile, CI multi-job, `packages/contracts`                              |
| [`docs/secrets.md`](./secrets.md)               | Princípios globais de segredos + ponteiros para cada app                                            |
| [`docs/code-standards.md`](./code-standards.md) | Clean Code global (naming, booleans, conditionals, params, magic numbers) — vale para todos os apps |
| [`docs/decisions.md`](./decisions.md)           | Index of all ADRs (0001–0014) with real statuses, summaries and the new-ADR convention              |
| [`docs/adrs/`](./adrs/)                         | ADR files (new ones live here; older texts archived in git history)                                 |

> The per-app `AGENTS.md` files (`mobile/AGENTS.md`, `api/AGENTS.md`) are the entry points for
> each workspace.

## Mobile (`apps/mobile`, workspace `@base/mobile`) — [`mobile/AGENTS.md`](./mobile/AGENTS.md)

| File                                                   | Content                                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./mobile/architecture.md)     | Code organization: modules, `shared`, layers, dependency direction, state, navigation, lists, environments (with diagrams) |
| [`docs/stack.md`](./mobile/stack.md)                   | Full stack, key dependencies and scripts (React Native, Expo SDK 57, tooling)                                              |
| [`docs/code-standards.md`](./mobile/code-standards.md) | How to write code: conventions, naming, imports, module organization, layer prohibitions, forms/queries/mutations          |
| [`docs/secrets.md`](./mobile/secrets.md)               | Secret handling on the client: what may enter the bundle, SecureStore, safe logging and sanitizers                         |
| [`docs/flows.md`](./mobile/flows.md)                   | Key flows in Mermaid: login/hydration, 401+refresh single-flight, build/OTA, logout                                        |
| [`docs/limits.md`](./mobile/limits.md)                 | Exhaustive list of forbidden patterns and anti-patterns                                                                    |
| [`docs/maintenance.md`](./mobile/maintenance.md)       | Checklist to keep the mobile docs and the code in sync                                                                     |

## API (`apps/api`, workspace `@base/api`) — [`api/AGENTS.md`](./api/AGENTS.md)

| File                                                | Content                                                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./api/architecture.md)     | API layout (`app/config/plugins/modules/shared`), layers, dependency direction, Env (Zod), degraded-mode infra |
| [`docs/stack.md`](./api/stack.md)                   | Fastify 5, Zod 4, Prisma, Postgres, Redis, Argon2, Vitest, scripts, Docker, E2E                                |
| [`docs/code-standards.md`](./api/code-standards.md) | API conventions: modules, barrels, named exports, Zod schemas, controller/service/repository split             |
| [`docs/secrets.md`](./api/secrets.md)               | API env vars, `JWT_*_SECRET`, `.env`/`.env.test`, log redaction                                                |
| [`docs/flows.md`](./api/flows.md)                   | API key flows (Mermaid): login, refresh + reuse detection, logout; token model                                 |
| [`docs/limits.md`](./api/limits.md)                 | Forbidden patterns for the API                                                                                 |
| [`docs/maintenance.md`](./api/maintenance.md)       | Checklist to keep the API docs and the code in sync                                                            |

> Note: the previous `docs/` folder was consolidated into this one. If you see a reference to
> `docs/` that does not resolve, treat it as stale and report it (see
> [`docs/maintenance.md`](./mobile/maintenance.md)).
