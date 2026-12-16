# Giro — AI Agent Instructions

This document is the entry point for any AI agent (or human) working in this monorepo.
Read it before writing or changing code. Detail lives in `.agents/docs/`; the rule _here_ is:
**follow this overview, then the sibling documents — never guess.**

## What this project is

Giro is a mobile app built on this monorepo's reusable platform, using React Native + Expo SDK 57,
a Fastify backend, and shared contracts. The monorepo contains `apps/mobile` (React Native),
`apps/api` (Fastify), and `packages/contracts` (the single source of truth for front/back
contracts, `@base/contracts`).
The layout anticipates `apps/web` (see Monorepo).

## Source-of-truth hierarchy

Conflicts are resolved top-down. Never invent requirements; trace to these sources.

1. **ADRs** — architecture decisions. In any conflict, **the ADR wins**.
   Indexed with real status in [`.agents/docs/decisions.md`](.agents/docs/decisions.md).
2. **Architecture guides** — consolidated operational rules, grouped by scope:
   - **Comum**: [`.agents/docs/monorepo.md`](.agents/docs/monorepo.md) (workspaces, CI),
     [`.agents/docs/secrets.md`](.agents/docs/secrets.md) (secret handling across apps),
     [`.agents/docs/security-owasp.md`](.agents/docs/security-owasp.md) (security controls across apps),
     [`.agents/docs/code-standards.md`](.agents/docs/code-standards.md) (global Clean Code rules).
   - **Mobile** (`apps/mobile`): [`.agents/docs/mobile/architecture.md`](.agents/docs/mobile/architecture.md)
     (how code is organized), [`.agents/docs/mobile/code-standards.md`](.agents/docs/mobile/code-standards.md)
     (how to write it), [`.agents/docs/mobile/stack.md`](.agents/docs/mobile/stack.md) (stack and scripts),
     [`.agents/docs/mobile/secrets.md`](.agents/docs/mobile/secrets.md) (client secrets),
     [`.agents/docs/mobile/flows.md`](.agents/docs/mobile/flows.md) (key flows),
     [`.agents/docs/mobile/limits.md`](.agents/docs/mobile/limits.md) (forbidden patterns).
   - **API** (`apps/api`): [`.agents/docs/api/AGENTS.md`](.agents/docs/api/AGENTS.md) (entry),
     [`.agents/docs/api/architecture.md`](.agents/docs/api/architecture.md),
     [`.agents/docs/api/stack.md`](.agents/docs/api/stack.md),
     [`.agents/docs/api/flows.md`](.agents/docs/api/flows.md).
3. **OpenCode Skill** `.opencode/skills/web-to-react-native/SKILL.md` — guides and validates
   Web-to-RN conversions. It **orients and validates, never replaces human decisions** and never
   overrides an ADR.

## Architecture overview

### Modular organization

- Code lives in `apps/mobile/src/modules/<domain>` (one module = one cohesive domain, 1..N
  screens) plus `apps/mobile/src/shared` for transversal resources.
- **No global technical folders** — a global `src/screens`, `src/components`, or `src/hooks`
  is forbidden.
- Existing modules: `auth`, `home`, `history`, `settings`. Documented as future: `user`, `chat`.
- Dependency direction is **`modules → shared`**; `shared` never imports from modules.
- Promote code to `shared` only with concrete reuse (at least two consumers) or when it is
  transversal infrastructure (api, design-system, observability, config, session, query, state).
  Never anticipate future reuse.

### Layer responsibilities

Code flows through layers: Screen, Hooks/Controllers, Services/Use Cases, shared API client,
then Backend.

- **Screen**: render UI and delegate to a hook. No business logic. No direct API calls.
- **Hooks/Controllers**: coordinate interface state and behavior. No complex domain rules, no
  direct fetch.
- **Services/Use Cases**: encapsulate calls, rules and integrations. No importing React components.
- **API Client** (`shared/api`): HTTP transport, headers, errors, tokens, cancellation. Must not
  know specific domains.
- The shared `apiClient` is the **only HTTP entry point**. Visual components and Screens never
  call `fetch` directly.

### Code conventions

- **Named exports only**; never `export default` (exception: Expo Router route files required by
  the framework).
- Ship an `index.ts` barrel that re-exports in every folder that exports files.
- **One component per file**.
- No empty folders; create subfolders only when there is real content.
- Naming: Screens `NomeScreen.tsx` in `screens/<NomeScreen>/`; Components PascalCase; hooks
  `useNome`; services `NomeService`; schemas `nomeSchema`; atoms `nomeAtom`; types and interfaces
  PascalCase.
- Import order: package imports first, then relative. Prefer barrel imports over deep paths.
- Import alias: `@/*` → `apps/mobile/src/*`.

### State

- Local component state: `useState` / `useReducer`.
- Server/cache state: **TanStack Query** (queries, mutations, `useInfiniteQuery` +
  `onEndReached`). Query client defaults: retry 1, staleTime 30s, gcTime 5min,
  refetchOnWindowFocus false; mutations retry 0.
- Global client-side state: **Jotai** (e.g. `sessionAtom`) — **never** for server cache.
- Forms: React Hook Form + Zod; schemas in `<domain>/schemas/<nome>Schema.ts`.

### Authentication and session

- **Access token**: short-lived, **memory only** (Jotai `sessionAtom`), never persisted.
- **Refresh token** — transport híbrido (`POST /api/v1/auth/refresh` aceita cookie **ou** body
  `{ refreshToken }`): native armazena em Expo SecureStore (`@/shared/session/secureStore`, key
  `auth.refreshToken`) e envia no body; web vive em **cookie httpOnly** setado pela API e envia sem
  body (`credentials: 'include'`). Nunca AsyncStorage, localStorage ou env vars.
- On **401**, the apiClient refreshes via sessionManager (single-flight, single `refreshPromise`)
  and **replays the original request once**; a definitive failure clears the session.
- Auth guards live in route-group layouts, **never in Screens**. Logout uses `navigation.replace`.
- The token provider is active on **all platforms**; `secureStore` stays a no-op on web (session
  via cookie).

### Navigation and native experience

- `SafeAreaProvider` mounted once at the root layout; screens use `SafeAreaScreen`, never
  dispersed `useSafeAreaInsets()`.
- `KeyboardScreen` handles keyboard avoiding (iOS `padding`, Android none;
  `keyboardShouldPersistTaps="handled"`). Chats use their own strategy, no fixed offset.
- Programmatic navigation via the `navigation` helper: `push`, `replace`, `back`, `present`.
- Deep links: scheme `giro`, central `parseDeepLink` + `useDeepLink`, **allowlist only**
  (`/`, `/login`, `/settings`) — never arbitrary paths.
- Gestures: `GestureHandlerRootView` at root; use the native gesture handlers; never simulate
  drag with `onScroll`/`onTouchMove`.

### Lists and performance

- Small/finite lists (~10–20, under viewport): `ScrollView`/`ListScreen`.
- Long lists, datasets, chats, history: `DataList` (wrapper over `@shopify/flash-list`).
- Paginate with `useInfiniteQuery`; `keyExtractor` must be a stable domain id, **never the
  index**; memoize `renderItem`. Reference: `modules/history/screens/HistoryScreen`.

### Design System

- All UI uses `apps/mobile/src/shared/design-system` with semantic components:
  Button, Input, Text, Card, Badge, Avatar, Modal, Sheet, ListItem, IconButton, FormField,
  EmptyState, LoadingState, ErrorState.
- Consume semantic props (variant/size); consumers never depend on NativeWind internals.
- Do not create new generic components or duplicate primitives without a real, repeated need;
  suggest new DS components only with clear reuse.

### Observability

- Sentry is centralized in `@/shared/observability`; environment and release are set at boot.
- `apiClient` reports failures through the observability reporter with sanitized data.
- Sanitizers redact tokens, passwords, and JWT/`sk-`/`ghp_`/`AKIA` values.
- PostHog (analytics/flags) is reserved but not yet integrated.

### Environments and build

Three isolated environments driven by EAS profiles: **Development** (local `__DEV__`, no
channel/OTA), **Preview** (channel `preview`, internal distribution), **Production**
(channel `production`, store). `runtimeVersion: { policy: 'fingerprint' }` means a native change
requires a new build, while JS/assets changes ship as OTA on their channel. Never send a native
change via OTA; never publish to the wrong channel.

### Secrets

- Only `EXPO_PUBLIC_*` values, public identifiers and `PLACEHOLDER_*` configs may enter the
  bundle.
- Forbidden in client code: private keys, keystores, DB credentials, admin tokens,
  `SENTRY_AUTH_TOKEN` (an EAS secret), OAuth `client_secret`. Never commit `.env`.
- Never `console.log` sensitive backend payloads — use `safeLog` from
  `@/shared/observability`. Full policy in [`.agents/docs/secrets.md`](.agents/docs/secrets.md).

## AI directive (10 rules, ADR-0001)

1. Prefer existing Design System components over building alternatives.
2. Do not create new generic components without a real, repeated need.
3. Do not duplicate primitives that already exist.
4. Do not scatter repeated NativeWind class strings when an abstraction already exists.
5. No business logic in Screens.
6. No direct API calls in visual components.
7. Translate Web intent to native patterns, not just swapped HTML tags.
8. Preserve existing variants and public contracts.
9. Suggest new DS components only with clear reuse across consumers.
10. Treat the ADRs as the source of truth; on conflict, the ADR wins.

## Quality gates (before finishing any task)

1. Run `cd apps/mobile && npm run validate` (lint → typecheck → tests) and make it pass.
2. Consult the Skill guardrails (`.opencode/skills/web-to-react-native/`) for UI work.
3. Use `LoadingState` / `EmptyState` / `ErrorState` for loading/empty/error states.
4. Do not introduce secrets or sensitive logging.
5. Do not silently contradict an ADR; if the architecture changes, propose a new ADR
   (see [`.agents/docs/decisions.md`](.agents/docs/decisions.md)).

## Getting started (quick reference)

- Monorepo workspaces, scripts and CI: [`.agents/docs/monorepo.md`](.agents/docs/monorepo.md).
- Choose the right environment: see [`.agents/docs/mobile/architecture.md`](.agents/docs/mobile/architecture.md).
- Mobile stack, dependencies and scripts: [`.agents/docs/mobile/stack.md`](.agents/docs/mobile/stack.md).
- Write mobile code per [`.agents/docs/mobile/code-standards.md`](.agents/docs/mobile/code-standards.md).
- Key mobile flows (login, hydration, 401+refresh, build/OTA, logout): [`.agents/docs/mobile/flows.md`](.agents/docs/mobile/flows.md).
- Forbidden patterns (mobile): [`.agents/docs/mobile/limits.md`](.agents/docs/mobile/limits.md).
- API stack and flows: [`.agents/docs/api/AGENTS.md`](.agents/docs/api/AGENTS.md).
- Keep code and docs in sync: [`.agents/docs/mobile/maintenance.md`](.agents/docs/mobile/maintenance.md).
- App-specific instructions: `apps/mobile/AGENTS.md` and `apps/api/AGENTS.md` (point back here).
