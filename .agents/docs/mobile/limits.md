# Mobile Limits and Anti-Patterns

> Exhaustive list of **forbidden** patterns. Consolidates `mobile-playbook.md`, `navigation.md`,
> and ADRs. If a rule here conflicts with an ADR, **the ADR prevails** — propose a new ADR before
> changing the architecture.

## Structure and layers

- ❌ Global technical directories (`src/screens`, `src/components`, global `src/hooks`).
- ❌ Import another module's internal implementation instead of its `index.ts` barrel.
- ❌ Move code to `shared` for speculative future reuse (requires at least two real consumers or
  cross-cutting infrastructure).
- ❌ Use `export default` (named exports only; exception: Expo Router route files required by the
  framework).
- ❌ Put business logic in a Screen.
- ❌ Call the API or `fetch` directly from visual components or Screens (use `@/shared/api`
  `apiClient`).
- ❌ Make Hooks/Controllers contain complex domain rules or direct HTTP calls.
- ❌ Make the API client aware of specific domains.

## State and data

- ❌ Use Jotai for server cache (use TanStack Query).
- ❌ Load an entire large dataset without pagination (use `useInfiniteQuery` + `onEndReached`).
- ❌ Use list indexes as keys or omit memoization for long lists.

## Authentication and secrets

- ❌ Persist access tokens (memory/Jotai only).
- ❌ Store refresh tokens in AsyncStorage or env vars (use Expo SecureStore/`secureStore`).
- ❌ Use `console.log`/`console.debug` for backend payloads that may contain sensitive data; use
  `safeLog`.

## Navigation and native experience

- ❌ Scatter `useSafeAreaInsets()` when `SafeAreaScreen` handles the case.
- ❌ Use a fixed-offset `KeyboardAvoidingView` for chats (use their own strategy).
- ❌ Allow deep links outside the allowlist (`/`, `/login`, `/settings`).
- ❌ Put auth guards in Screens (they belong in route-group layouts).
- ❌ Simulate drag gestures with `onScroll`/`onTouchMove`.

## Performance and UI

- ❌ Render heavy list items (animations/large images) without memoization in long lists.
- ❌ Recreate styles/functions on every render inside list items when it affects performance.
- ❌ Omit `LoadingState`/`EmptyState`/`ErrorState` for relevant loading, empty, and error states.

## Environments and architecture

- ❌ Ship native changes through OTA (fingerprint changes require a new build).
- ❌ Publish an update to the wrong channel (preview/production are isolated).
- ❌ Treat the Skill as a substitute for human architecture decisions; it guides and validates.
- ❌ Silently contradict ADRs; the ADR prevails in a conflict.
- ❌ Ignore guardrails MOB-129..137 and the `evals/` criteria.
