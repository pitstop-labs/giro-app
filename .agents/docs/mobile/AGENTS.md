# AI Context — Mobile (`apps/mobile`)

This folder is the source of architectural and operational documentation for the **mobile** app
(`apps/mobile`, workspace `@base/mobile`). Read the root [`AGENTS.md`](../../AGENTS.md) and the
common [`.agents/AGENTS.md`](../../AGENTS.md) first — they are the global entry points.

Then go deeper in the sibling files below. Every fact traces to the ADRs (`../decisions.md`) and
to the code under `apps/mobile/src/`; nothing is invented.

## Sibling files

| File | Content |
|---|---|
| [`architecture.md`](./architecture.md) | How code is organized: modules, `shared`, layers, dependency direction, state, navigation, lists, environments (with diagrams) |
| [`stack.md`](./stack.md) | Full stack, key dependencies and scripts (React Native, Expo SDK 57, tooling) |
| [`google-login-environments.md`](./google-login-environments.md) | Configure Google OAuth clients, EAS, and the API by environment |
| [`code-standards.md`](./code-standards.md) | How to write code: conventions, naming, imports, module organization, layer prohibitions, forms/queries/mutations, Clean Code (React/React Native) |
| [`secrets.md`](./secrets.md) | Secret handling on the client: what may enter the bundle, SecureStore, safe logging and sanitizers |
| [`flows.md`](./flows.md) | Key flows in Mermaid: login/hydration, 401+refresh single-flight, build/OTA, logout |
| [`limits.md`](./limits.md) | Exhaustive list of forbidden patterns and anti-patterns |
| [`maintenance.md`](./maintenance.md) | Checklist to keep this documentation and the code in sync |

> The mobile app follows the 10 AI guardrails of ADR-0001 and the `web-to-react-native` Skill
> (`.opencode/skills/web-to-react-native/`), which orients and validates Web-to-RN conversions.
