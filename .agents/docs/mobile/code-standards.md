# Code Standards — Context for AI

> How to write code correctly. Source: ADR-0001/0009/0013, mobile-playbook and quality-dx.
> These are **hard rules**; a lint/typecheck/test gate (`npm run validate`) enforces the
> import and naming conventions.

## Module organization

- Code lives in `apps/mobile/src/modules/<domain>` (one module = one cohesive domain,
  1..N screens) plus `apps/mobile/src/shared` for transversal resources.
- **No global technical folders** (global `src/screens`, `src/components`, `src/hooks` are
  forbidden).
- Existing modules: `auth`, `home`, `history`, `settings`. Futures: `user`, `chat`.
- Dependency direction: **`modules → shared`**; `shared` **never** imports `modules`.
- A module should not reach into another module's internals; use its barrel `index.ts`.
- Promote to `shared` only with concrete reuse (≥ 2 consumers) or transversal infrastructure
  (api, design-system, observability, config, session, query, state). Never speculative.

## Layer flow and responsibilities

Canonical flow: `Screen → Hooks/Controllers → Services/Use Cases → shared/api → Backend`.

| Layer | Responsibility | Forbidden |
|---|---|---|
| Screen | Render UI and delegate to a hook | Business logic; direct API call |
| Hooks/Controllers | Coordinate interface state and behavior | Complex domain rules; direct `fetch` |
| Services/Use Cases | Encapsulate calls, rules, integrations | Importing React components |
| API Client (`shared/api`) | HTTP transport, headers, errors, tokens, cancellation | Knowing specific domains |

- The shared `apiClient` is the **only HTTP entry point**. Visual components and Screens never
  call `fetch` directly.
- Routes (`src/app/**`) are thin files that only mount the Screen.

## Conventions

- **Named exports only**; never `export default` (exception: Expo Router route files required
  by the framework).
- **`index.ts` barrel** re-exports every folder that exports files.
- **One component per file**.
- No empty folders; create subfolders only when there is real content.

## Naming

| Concept | Convention |
|---|---|
| Screen | `NomeScreen.tsx` in `screens/<NomeScreen>/` (+ `index.ts`) |
| Route file | `src/app/**` thin file mounting the Screen |
| Component | PascalCase |
| Hook | `useNome` |
| Service | `NomeService` (object) |
| Schema | `nomeSchema` |
| Atom | `nomeAtom` |
| Types / Interfaces | PascalCase |
| Helpers | camelCase |

## Imports

- Alias: `@/*` → `apps/mobile/src/*`; `@/assets/*`.
- Import order: package imports first, then relative. Prefer barrel imports over deep paths.

## State

| Type | Solution |
|---|---|
| Local (component) | `useState` / `useReducer` |
| Server / cache | **TanStack Query** (queries, mutations, `useInfiniteQuery` + `onEndReached`) |
| Global client-side | **Jotai** (e.g. `sessionAtom`) — never for server cache |
| Forms | React Hook Form + Zod (`useZodForm`; schemas in `schemas/<nome>Schema.ts`) |

- `queryClient` defaults (`@/shared/query`): retry 1, `staleTime` 30s, `gcTime` 5min,
  `refetchOnWindowFocus` false; mutations retry 0.
- Query errors are reported to Sentry with a **sanitized** `queryKey`.

## Observability

- Sentry centralized in `@/shared/observability`; environment and release set at boot.
- `apiClient` reports failures via the observability reporter with sanitized data and no auth
  header.
- Use `safeLog` for anything that could carry sensitive backend data; never `console.log` it.

## Design System

- All UI uses `apps/mobile/src/shared/design-system` with semantic components: Button, Input,
  Text, Card, Badge, Avatar, Modal, Sheet, ListItem, IconButton, FormField, EmptyState,
  LoadingState, ErrorState.
- Consume semantic props (variant/size); never depend on NativeWind internals.
- Do not create new generic components or duplicate primitives without a real, repeated need;
  suggest new DS components only with clear reuse.

## Web → React Native mapping

Translate Web intent to native patterns (ADR-0001), not just swapped tags:

| Web | React Native |
|---|---|
| div/section/main/header/footer | View |
| span/p/h1–h6 | Text |
| button | Pressable / Button |
| a | Link / Pressable |
| img | Image |
| input/textarea | TextInput / Input (TextInput multiline) |
| ul/ol/li | View / virtualized list |
| onClick | onPress |
| window.location / React Router | Expo Router |
| localStorage | AsyncStorage / SecureStore |
| CSS overflow scroll | ScrollView / FlatList / FlashList |

See `.opencode/skills/web-to-react-native/SKILL.md` for the full guardrails.

## Clean Code: React / React Native

> Framework-specific Clean Code rules. The general, language-agnostic rules live in
> [`../../code-standards.md`](../../code-standards.md) and apply here too.

### Component extraction

- Extract a component when: **(a)** the markup is repetitive, or **(b)** JS logic before the
  `return` belongs to a specific sub-part of the UI.
- **Do not extract just for size.** Clean code has nothing to do with file/component size — a
  long, cohesive component is better than a short, scattered one.

### Pure components

- **Decouple from context**: pass behavior through callbacks via `props` instead of hardcoding
  it inside the component. The component stays reusable and testable.
- Create components in a limited context, but design them so they can move to a broader one
  (e.g. `shared/design-system`) without rewiring — this aligns with ADR-0001
  (`suggest new DS components only with clear reuse`).

### Functions and events naming

| Kind | Convention | Example |
|---|---|---|
| Internal function triggered by a user action (click, submit, API call) | `handle*` | `handleSubmit`, `handleDismiss` |
| Callback prop passed to a child component | `on*` (follows the HTML event pattern) | `onPress`, `onChangeText` |

- `handle*` belongs to the component owning the action; `on*` is the contract a parent hands
  down. Do not mix the two.

### Composition vs customization

- Prefer the **composition pattern** (compound components) over prop-based customization. Break
  the UI into named sub-parts — `Root`, `FormField`, `Label`, `Icon`, `ErrorMessage` — each
  composable and optional.
- Prop-based customization becomes unmaintainable once a component grows many props:
  every new flag snowballs into conditionals inside a single component. Compose instead.
- This is exactly how `shared/design-system` semantic components are built: consume semantic
  props, never NativeWind internals.
