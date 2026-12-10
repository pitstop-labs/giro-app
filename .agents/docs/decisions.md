# Architecture decisions (ADRs) — Context for AI

> Index of the architecture decision records with **real status** (read from the ADR headers).
> The full ADR texts live in git history (they were archived when the `docs/` folder was
> consolidated here). This file is the working index; their knowledge is distilled across the
> sibling files in this folder.

## Important note on status

- **Accepted** = canonical decision. **Proposed** = under evaluation (treat with caution).
- **Rejected** = decision discarded; the record stays for history (e.g. ADR-0014).
- **Proposed ≠ not implemented.** Some Proposed ADRs are already **implemented in code**
  (e.g. ADR-0008 — the Skill is delivered; ADR-0009 — the modular structure is the codebase
  basis). Check the code before discarding an ADR because it is Proposed.

## ADR index

| ADR | Decision | Status | Summary |
|---|---|---|---|
| 0001 | Base architecture of the mobile platform | **Accepted** | Canonical source. Layer flow, stack (RN+Expo+Router+TS+NativeWind), TanStack Query, Jotai, SecureStore, Sentry, QA. Skill proposal and 10 AI guardrails. |
| 0002 | Definitive monorepo structure | Proposed | `apps/` + shared `packages/` (types, schemas, contracts); UI not shared by obligation. |
| 0003 | Authentication and session strategy | **Accepted** | Access in memory (Jotai) + refresh in SecureStore (`auth.refreshToken`), rotation, single-flight. |
| 0004 | Mobile Design System | Proposed | DS in `src/shared/design-system` with tokens + semantic variants. |
| 0005 | Environments and EAS strategy | **Accepted** | Dev/Preview/Production isolated; `runtimeVersion: fingerprint`. |
| 0006 | Chat and streaming architecture | Proposed | `Conversation`/`Message` as domain; UI unaware of AI provider; **streaming protocol still undecided**. |
| 0007 | Observability and analytics | **Accepted** | Centered Sentry in `@/shared/observability`; sanitization; PostHog pending. |
| 0008 | Conventions for agents and OpenCode Skill | Proposed | Local `web-to-react-native` Skill in `.opencode/skills/`; orients and validates, never replaces human decisions; ADR wins on conflict. **Implemented.** |
| 0009 | Modular structure of the mobile app | Proposed | Domain modules + `shared`; `modules → shared`. **Implemented.** |
| 0010 | Navigation and native experience | **Accepted** | SafeAreaScreen, KeyboardScreen, `navigation` helper, deep links with allowlist. |
| 0011 | Lists and performance | **Accepted** | FlashList/DataList, pagination, stable keys. |
| 0012 | Security and secrets | **Accepted** | Only `EXPO_PUBLIC_*` in the bundle; `safeLog`; gitleaks in CI. |
| 0013 | Quality and Developer Experience | **Accepted** | ESLint/Prettier/TS strict/`validate`; CI with gitleaks. |
| 0014 | API backend and type-safe contracts (ts-rest + Fastify) | **Rejeitada** | Rejected. ts-rest was discarded; the contracts live in `@base/contracts` (`packages/contracts`) as a **zod-only single source of truth**, consumed directly by `apps/api` and `apps/mobile`. |

> Always confirm the **header of the ADR file** (now archived in git history), not an index that
> may drift. ADR-0001 is always the canonical source; on conflict, the ADR wins.

## Where each ADR's guidance lives now

- Mobile — modular structure, layers, state, DS, navigation, lists, environments, observability,
  chat: [`mobile/architecture.md`](./mobile/architecture.md).
- Mobile stack, dependencies and scripts: [`mobile/stack.md`](./mobile/stack.md).
- Mobile writing conventions (forms/queries/mutations): [`mobile/code-standards.md`](./mobile/code-standards.md).
- Secrets and safe logging (global): [`secrets.md`](./secrets.md); by app:
  [`mobile/secrets.md`](./mobile/secrets.md), [`api/secrets.md`](./api/secrets.md).
- Mobile key flows (login, 401+refresh, build/OTA, logout): [`mobile/flows.md`](./mobile/flows.md).
- Mobile forbidden patterns: [`mobile/limits.md`](./mobile/limits.md).
- API (Fastify, Env Zod, auth rotation, degraded-mode): [`api/architecture.md`](./api/architecture.md),
  [`api/flows.md`](./api/flows.md), [`api/stack.md`](./api/stack.md).
- Monorepo (workspaces, CI, contracts): [`monorepo.md`](./monorepo.md).

## New-ADR convention

```
ADR-<NNNN>-<slug>.md
```

- `<NNNN>` zero-padded 4 digits, sequential (next = **ADR-0015**).
- `<slug>` lowercase, no accents, hyphens, ≤ 50 characters.
- Header with `Status` (Proposta | Aceita), `Data`, `Relacionada` (ADR-0001) and `Backlog`.
- MADR sections: `Context → Decision → Alternatives considered → Consequences`.
- Keep `Proposta` until accepted in review; add the new entry to this index and reevaluate the
  next ADR number.

### ADR file location

- New ADR files live in [`.agents/adrs/`](adrs/) (e.g. `ADR-0014-api-backend-ts-rest.md`),
  following the naming convention above. Older ADR texts (0001–0013) were archived in git
  history during the `.agents/` consolidation; this index is their working record.
