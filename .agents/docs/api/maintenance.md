# Documentation maintenance checklist — API (`apps/api`)

> Keeps this documentation (`.agents/api/*`) **in sync with the code**. Documentation
> that drifts misleads AI agents. Run the checks below and fix any divergence.

| Item | How to verify | Frequency |
|---|---|---|
| **`.agents/api` vs code** | Compare `src/modules/*`, `src/plugins/*`, `src/config/*`, `src/shared/*` in [`architecture.md`](./architecture.md) against the real directory. | Every structure change |
| **Stack / versions** | [`stack.md`](./stack.md) vs `apps/api/package.json` (Fastify, Prisma, Zod, Node). | When updating deps |
| **Scripts** | Scripts in [`stack.md`](./stack.md) vs `apps/api/package.json` and root `package.json` (workspaces). | When changing tooling |
| **Env schema** | Env vars in [`secrets.md`](./secrets.md)/[`stack.md`](./stack.md) vs `src/config/env.ts` and `.env.example`. | When changing config |
| **Auth model** | [`flows.md`](./flows.md) token model vs `src/modules/auth` (rotation, reuse detection). | When changing auth |
| **Internal links** | Verify all relative links in the docs resolve. | Monthly |
| **Secrets audit** | Run the audit grep from [`secrets.md`](./secrets.md) over `apps/api/src`, `*.ts`; ensure only `PLACEHOLDER_*`/examples. | Pre-release / monthly |
| **Contracts** | Keep the contract state (ADR-0014 **Rejected**; `@base/contracts` in `packages/contracts`) in sync with `apps/api` and `apps/mobile`. | Every contract change |

## Golden rule

If the code and the documentation diverge, **the documentation follows the code**. When the
architecture changes, update the corresponding doc/ADR in the same change — or propose a new ADR
before implementing (see [`decisions.md`](../decisions.md)).
