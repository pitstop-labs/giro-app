# Stack — Context for AI

> Full stack, key dependencies and scripts. Source: `apps/mobile/package.json`, `eas.json`,
> ADR-0001/0005/0013. Verify versions against `apps/mobile/package.json`
> (see [`maintenance.md`](./maintenance.md)).

## Runtime and framework

| Area | Choice |
|---|---|
| Framework | React Native **0.86** |
| Platform layer | **Expo SDK 57** (with Expo Router, typed routes, React Compiler experiments) |
| Navigation | **Expo Router** (file-based routes in `apps/mobile/src/app/**`) |
| Language | **TypeScript** (strict) |
| Styling | **NativeWind** (Tailwind) |
| Package manager | npm (`npm ci --legacy-peer-deps` in CI) |
| Node | ≥ 22.13 (see `apps/mobile/.nvmrc`) |

> Expo v57: read https://docs.expo.dev/versions/v57.0.0/ before writing any code.

## State and data

| Concern | Library |
|---|---|
| Server / cache state | **TanStack Query** (queries, mutations, `useInfiniteQuery` + `onEndReached`) |
| Global client state | **Jotai** |
| Local state | `useState` / `useReducer` |
| Forms | **React Hook Form** + **Zod** |
| HTTP | shared `apiClient` in `@/shared/api` (single source) |
| Secure storage | **Expo SecureStore** (refresh token only) |

## Navigation, gestures and lists

| Concern | Library |
|---|---|
| Virtualized lists | **@shopify/flash-list** (via `DataList`) |
| Gestures | **React Native Gesture Handler** + **Reanimated** |
| Bottom sheet | @gorhom/bottom-sheet (DS `Sheet`) |
| Design reference only | react-native-reusables (evaluated, **not installed**; never import) |

## Observability and analytics

| Concern | Library |
|---|---|
| Error monitoring | **Sentry** (`@sentry/react-native`) via `@/shared/observability` |
| Analytics / flags | PostHog — **reserved, not yet integrated** |

## Development tooling

| Concern | Tool |
|---|---|
| Lint | ESLint + `eslint-config-expo` |
| Format | Prettier |
| Tests | Vitest + `@testing-library/react-native` |
| UI preview | Storybook |
| Secret scanning (CI) | Gitleaks |

## Scripts (run inside `apps/mobile`)

`npm start` · `npm run ios|android|web` · `npm run lint` · `npm run typecheck` ·
`npm test` (vitest) · `npm run format` / `npm run format:check` ·
`npm run validate` (= lint → typecheck → tests)

## EAS / build

`eas build --profile development|preview|production` ·
`eas update --channel preview|production` (OTA)

## Environments

| Environment | EAS profile | Channel | Distribution | Bundle id |
|---|---|---|---|---|
| Development | `development` | — (no OTA) | local `__DEV__` | configured base + `.dev` |
| Preview | `preview` | `preview` | internal | configured base + `.preview` |
| Production | `production` | `production` | store | configured base |

- `APP_BUNDLE_IDENTIFIER_BASE` (optional override; default `com.pitstoplabs.giroapp`) resolves
  these identifiers. Without an override: `com.pitstoplabs.giroapp.dev`,
  `com.pitstoplabs.giroapp.preview` and `com.pitstoplabs.giroapp`.
- `runtimeVersion: { policy: 'fingerprint' }`: a native change requires a **new build**;
  JS/assets ship as **OTA** on their channel. Channels are isolated.
- `EXPO_PUBLIC_ENV` resolves the active environment.
