# Mobile Platform Architecture — AI Context

> Deepens the common [`.agents/AGENTS.md`](../../AGENTS.md) index and the root
> [AGENTS.md](../../AGENTS.md). Everything here traces to the ADRs and checks
> against the code in `apps/mobile/src/`. The original `docs/architecture/` guides were
> consolidated into this folder and the ADR texts are archived in git history.

## Code layout (current implementation)

Canonical flow: `Screen → Hooks/Controllers → Services/Use Cases → shared/api → Backend`.

```mermaid
flowchart LR
    subgraph M["src/modules/<domain>"]
        S["Screen"] --> H["Hooks / Controllers"]
        H --> SV["Services / Use Cases"]
    end
    subgraph SH["src/shared"]
        SV --> A["api / apiClient"]
    end
    A --> B["Backend"]
    H -.-> Q["query (TanStack Query)"]
    H -.-> ST["state (Jotai)"]
```

### `src/modules/` (currently implemented)

| Module     | Contents                                                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`     | hooks (`useLogin`, `useLoginForm`, `useLogout`), `schemas/loginSchema`, `screens/LoginScreen`, `services/AuthService`, `types/auth`, `bootstrap.ts`, `__tests__` |
| `home`     | `screens/HomeScreen`                                                                                                                                             |
| `history`  | `components/HistoryRow`, `screens/HistoryScreen` (reference virtualized list, 500 items)                                                                   |
| `settings` | `screens/SettingsScreen`                                                                                                                                         |

Documented as future modules: `user`, `chat` (ver ADR-0006).

### `src/shared/` (actual subfolders)

`api` · `components/form` · `components/keyboard` (`KeyboardScreen`) ·
`components/list` (`ListScreen`, `DataList`/FlashList) · `components/safe-area` (`SafeAreaScreen`) ·
`config` · `design-system` (tokens + components) · `hooks` (`useZodForm`) · `navigation`
(`router`, `deepLinks`) · `observability` (`sentry`, `sanitize`, `safeLog`, `reporter`) ·
`providers` (`AppProviders`) · `query` (`queryClient`) · `session` (`secureStore`,
`sessionStorage`) · `state` (`sessionAtom`, `sessionManager`, `useSession`) · `utils` (`cn`).

### Layer responsibilities

| Layer              | Responsibility                                        | Forbidden                                             |
| ------------------ | ----------------------------------------------------- | ----------------------------------------------------- |
| Screen             | Render UI and delegate to a hook                      | Business logic; direct API calls                      |
| Hooks/Controllers  | Coordinate UI state and behavior                       | Complex domain rules; direct `fetch` access           |
| Services/Use Cases | Encapsulate calls, rules, and integrations             | Import React components                               |
| API Client         | HTTP transport, headers, errors, tokens, cancellation | Know specific domains                                 |

Dependency direction: `modules → shared`; `shared` **never** imports from modules.

## State

| Type               | Solution                                                                  |
| ------------------ | ------------------------------------------------------------------------ |
| Local              | `useState` / `useReducer`                                                |
| Server/cache     | TanStack Query (queries, mutations, `useInfiniteQuery` + `onEndReached`) |
| Global client-side | Jotai (`sessionAtom`) — **never** server cache                         |
| Forms              | React Hook Form + Zod (`useZodForm`, schemas in `schemas/`)             |

`queryClient` defaults (`@/shared/query`): retry 1, `staleTime` 30s, `gcTime` 5min,
`refetchOnWindowFocus` false; mutations retry 0. Errors are reported to Sentry with a sanitized `queryKey`.

## Navigation and native experience (ADR-0010)

- `SafeAreaProvider` once in the root layout; screens use `SafeAreaScreen`.
- `KeyboardScreen` = KeyboardAvoidingView + ScrollView + SafeAreaScreen; iOS `behavior="padding"`,
  Android without `behavior`; `keyboardShouldPersistTaps="handled"`. Chats use their own strategy.
- Helper `navigation` (`@/shared/navigation`): `push`, `replace` (auth/logout), `back`, `present`.
- Deep links: scheme `giro`, `parseDeepLink` + `useDeepLink`, **allowlist** (`/`, `/login`, `/settings`).
- Gestures: `GestureHandlerRootView` at the root; RN Gesture Handler + Reanimated; `Sheet` is the reference.

## Lists (ADR-0011)

- Small/finite lists: `ScrollView`/`ListScreen`. Long lists/datasets/chats: `DataList` (FlashList).
- Paginate with `useInfiniteQuery`; use a stable `keyExtractor` (ID, never index) and memoized `renderItem`.
- FlashList v2 measures automatically (no `estimatedItemSize`); use `getItemType`/`overrideItemLayout` for variable heights.

## Environments (ADR-0005)

| Environment | EAS profile   | Channel      | Identifier      |
| ----------- | ------------- | ------------ | --------------- |
| Development | `development` | —            | configured bundle base + `.dev` |
| Preview     | `preview`     | `preview`    | configured bundle base + `.preview` |
| Production  | `production`  | `production` | configured bundle base |

`runtimeVersion: {policy: 'fingerprint'}` → native change requires a new build; JS/assets = OTA.
Channels are isolated. `EXPO_PUBLIC_ENV` resolves the environment.
