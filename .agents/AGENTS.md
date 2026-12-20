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
| [`docs/monorepo.md`](./docs/monorepo.md)             | Workspaces, scripts root, lockfile, CI multi-job, `packages/contracts`                              |
| [`docs/secrets.md`](./docs/secrets.md)               | Princípios globais de segredos + ponteiros para cada app                                            |
| [`docs/code-standards.md`](./docs/code-standards.md) | Clean Code global (naming, booleans, conditionals, params, magic numbers) — vale para todos os apps |
| [`docs/decisions.md`](./docs/decisions.md)           | Index of all ADRs (0001–0014) with real statuses, summaries and the new-ADR convention              |
| [`docs/decisions.md`](./docs/decisions.md)           | ADR index; full historical texts are archived in git history                                        |

> The per-app `AGENTS.md` files (`mobile/AGENTS.md`, `api/AGENTS.md`) are the entry points for
> each workspace.

## Mobile (`apps/mobile`, workspace `@base/mobile`) — [`mobile/AGENTS.md`](./docs/mobile/AGENTS.md)

| File                                                   | Content                                                                                                                    |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./docs/mobile/architecture.md)     | Code organization: modules, `shared`, layers, dependency direction, state, navigation, lists, environments (with diagrams) |
| [`docs/stack.md`](./docs/mobile/stack.md)                   | Full stack, key dependencies and scripts (React Native, Expo SDK 57, tooling)                                              |
| [`docs/code-standards.md`](./docs/mobile/code-standards.md) | How to write code: conventions, naming, imports, module organization, layer prohibitions, forms/queries/mutations          |
| [`docs/secrets.md`](./docs/mobile/secrets.md)               | Secret handling on the client: what may enter the bundle, SecureStore, safe logging and sanitizers                         |
| [`docs/flows.md`](./docs/mobile/flows.md)                   | Key flows in Mermaid: login/hydration, 401+refresh single-flight, build/OTA, logout                                        |
| [`docs/limits.md`](./docs/mobile/limits.md)                 | Exhaustive list of forbidden patterns and anti-patterns                                                                    |
| [`docs/maintenance.md`](./docs/mobile/maintenance.md)       | Checklist to keep the mobile docs and the code in sync                                                                     |

## API (`apps/api`, workspace `@base/api`) — [`api/AGENTS.md`](./docs/api/AGENTS.md)

| File                                                | Content                                                                                                        |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [`docs/architecture.md`](./docs/api/architecture.md)     | API layout (`app/config/plugins/modules/shared`), layers, dependency direction, Env (Zod), degraded-mode infra |
| [`docs/stack.md`](./docs/api/stack.md)                   | Fastify 5, Zod 4, Prisma, Postgres, Redis, Argon2, Vitest, scripts, Docker, E2E                                |
| [`docs/code-standards.md`](./docs/api/code-standards.md) | API conventions: modules, barrels, named exports, Zod schemas, controller/service/repository split             |
| [`docs/secrets.md`](./docs/api/secrets.md)               | API env vars, `JWT_*_SECRET`, `.env`/`.env.test`, log redaction                                                |
| [`docs/flows.md`](./docs/api/flows.md)                   | API key flows (Mermaid): login, refresh + reuse detection, logout; token model                                 |
| [`docs/limits.md`](./docs/api/limits.md)                 | Forbidden patterns for the API                                                                                 |
| [`docs/maintenance.md`](./docs/api/maintenance.md)       | Checklist to keep the API docs and the code in sync                                                            |

> Note: the previous `docs/` folder was consolidated into this one. If you see a reference to
> `docs/` that does not resolve, treat it as stale and report it (see
> [`docs/maintenance.md`](./docs/mobile/maintenance.md)).
