# Documentation maintenance checklist

> Keeps this documentation (`.agents/*`, ADRs) **in sync with the code**. Documentation that
> drifts from the code misleads AI agents (the AI context is generated 100% from these
> documents). Run the checks below and fix any divergence.

| Item | How to verify | Frequency |
|---|---|---|
| **ADR index vs headers** | Compare the `Status` in the [`decisions.md`](../decisions.md) table against the `Status` in the header of each ADR file. | Every new ADR / review |
| **Next ADR number** | `decisions.md` must point to `max NNNN + 1` (today `0014` → `0015`). | When adding an ADR |
| **`.agents` vs code** | Compare the module list (`src/modules/*`) and `shared/*` in [`architecture.md`](./architecture.md) against the real directory. | Every structure change |
| **Dependency direction** | Run `grep -r "@/modules" apps/mobile/src/shared` — must return **zero** matches (shared never imports modules). | Architecture PRs |
| **Naming / conventions** | Cross-check [`code-standards.md`](./code-standards.md) against the real code pattern (named exports, `index.ts`, thin screens). | Periodic review |
| **Internal links** | Verify all relative links in the docs resolve; no link should point to a non-existent path. | Monthly |
| **Skill and evals** | Check `.opencode/skills/web-to-react-native/` (SKILL.md, `examples/`, `evals/`) against the reference ADRs (0001, 0008, 0009, 0010, 0011). | When changing the Skill |
| **Dependency versions** | [`stack.md`](./stack.md) vs `apps/mobile/package.json` (Expo SDK, RN, key libs). | When updating deps |
| **Commands** | Scripts listed in [`stack.md`](./stack.md) and the root `AGENTS.md` vs `apps/mobile/package.json` and `eas.json`. | When changing tooling |
| **Secrets audit** | Run the audit grep from [`secrets.md`](./secrets.md) over `apps/mobile/src`, `*.ts`, `eas.json` (should return only `PLACEHOLDER_*`/examples). | Pre-release / monthly |
| **"Proposed" ADR status** | Review whether ADRs marked `Proposta` have already been implemented (e.g. 0008, 0009) and decide acceptance. | Architecture review |
| **Stale `docs/` references** | Search the repo for `docs/` references; the `docs/` folder was consolidated here, so any unresolved reference is stale and must be fixed or removed. | Every PR |

## Golden rule

If the code and the documentation diverge, **the documentation follows the code**. When the
architecture changes, update the corresponding ADR/doc in the same PR — or propose a new ADR
before implementing (see [`decisions.md`](../decisions.md)).

The AI context in this folder is consolidated from the ADRs and the code; keeping it in sync
ensures agents work from correct facts.
