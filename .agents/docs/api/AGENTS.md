# AI Context — API (`apps/api`)

This folder is the source of architectural and operational documentation for the **API**
(`apps/api`, workspace `@base/api`). Read the root [`AGENTS.md`](../../AGENTS.md) and the common
[`.agents/AGENTS.md`](../../AGENTS.md) first — they are the global entry points.

Then go deeper in the sibling files below. Every fact traces to the ADRs (`../decisions.md`) and
to the code under `apps/api/src/`; nothing is invented.

## Sibling files

| File                                       | Content                                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| [`architecture.md`](./architecture.md)     | How the API is organized: `app/config/plugins/modules/shared`, layers, dependency direction, Env (Zod), degraded-mode infra |
| [`stack.md`](./stack.md)                   | Stack and dependencies (Fastify 5, Zod 4, Prisma 6, Postgres, Redis, Argon2, Vitest), scripts, Docker, E2E                  |
| [`code-standards.md`](./code-standards.md) | Conventions: modules, barrels, named exports, Zod schemas, controller/service/repository split                              |
| [`flows.md`](./flows.md)                   | Key flows (Mermaid): login, refresh + reuse detection, logout; token model                                                  |
| [`secrets.md`](./secrets.md)               | Env vars, `JWT_*_SECRET` handling, `.env`/`.env.test` never committed, `.env.example` template                              |
| [`limits.md`](./limits.md)                 | Forbidden patterns for the API (secrets, logging payloads, client-side caching, etc.)                                       |
| [`maintenance.md`](./maintenance.md)       | Checklist to keep this documentation and the API code in sync                                                               |
| [`er-diagram.mmd`](./er-diagram.mmd)       | Database entity-relationship diagram written with mermaid                                                                   |

> The API was brought into the monorepo as-is (former ADR-0014, now **Rejected** — see
> [`../decisions.md`](../decisions.md)). Contracts come from `@base/contracts`
> (`../monorepo.md` → contratos compartilhados). The app package name is `@base/api`.
