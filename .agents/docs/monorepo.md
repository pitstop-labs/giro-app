# Monorepo — AI Context

> Monorepo structure, workspaces, and continuous integration. Sources: root `package.json`,
> `package-lock.json`, `.github/workflows/ci.yml`, ADR-0002.

## Layout

```
giro-app/
├── .agents/          # context documentation (common + mobile/ + api/)
├── .github/workflows/ci.yml
├── apps/
│   ├── mobile/       # React Native/Expo app (@base/mobile)
│   └── api/          # Fastify backend (@base/api) — brought in as a base
├── packages/
│   └── contracts/    # single source of truth for contracts (@base/contracts)
├── package.json      # workspaces + root scripts
└── package-lock.json # canonical lockfile (root only)
```

## Workspaces (npm)

The root `package.json` declares:

```json
"workspaces": ["apps/*", "packages/*"]
```

- **Canonical lockfile at the root** (`package-lock.json`). There are no `package-lock.json`
  files inside `apps/*` or `packages/*`.
- Run `npm install`/`npm ci` **from the root**; dependencies are hoisted to the root
  `node_modules`.
- Each workspace has a name such as `@base/mobile`, `@base/api`, or `@base/contracts` and
  declares `"engines": { "node": ">=22" }`.

## Root scripts

| Script | Workspace equivalent |
|---|---|
| `build:contracts` | `npm run build` (`@base/contracts`) |
| `dev:mobile` | `npm start` (`@base/mobile`) |
| `prepare:api` | start/wait for Docker services and apply API migrations |
| `dev:api` | `prepare:api` + contracts build + API dev server |
| `build:api` | `npm run build` (`@base/api`) |
| `lint:mobile` / `lint:api` | `npm run lint` |
| `typecheck:mobile` / `typecheck:api` | `npm run typecheck` / `type-check` |
| `test:mobile` / `test:api` | `npm test` |
| `validate:mobile` / `validate:api` | `npm run validate` |

> Scripts use `--workspace=@base/...`. Example: `npm run validate:api`.
> `dev:*`, `build:api`, `typecheck:*`, `test:*`, and `validate:*` run `build:contracts` first
> (the contracts' `dist` must exist for tsc/metro to resolve the package).

## CI (`.github/workflows/ci.yml`)

Three jobs:

1. **secret-scanning** — Gitleaks (all changes).
2. **mobile** — `apps/mobile`: lint → typecheck → tests.
3. **api** — `apps/api`: Postgres/Redis services → `prisma generate` → lint → type-check →
   migrations → `test:ci` (all Vitest tests).

Both jobs install from the root (`npm ci --legacy-peer-deps`, `working-directory: .`) and use the
root `package-lock.json` as `cache-dependency-path`.

## Shared contracts (`packages/contracts`)

This is the single type-safe source of truth for front-end/back-end communication
(`@base/contracts`). It separates schemas by domain (`src/users.schema.ts`, `src/auth.schema.ts`)
and re-exports them from a barrel (`src/index.ts`). **It does not use ts-rest** (ADR-0014 was
rejected): the API uses Fastify + Zod and consumes the schemas directly. `apps/api` (`auth`/`users`
schemas) and `apps/mobile` (login, session) import the same package, so changes to a contract must
be reflected in both.

- The package emits `dist/` (`npm run build:contracts`) and its `exports`/`main`/`types` point to
  `dist`, as required by the `apps/api` (`tsc`) build. Dev (tsx/metro) also reads `dist`.
- `prepare` rebuilds `dist` during `npm install`; root and app `pre*` scripts already chain the
  contracts build (see the scripts table).

## Conventions

- Install or update dependencies from the root; never run `npm install` inside a workspace (it
  creates an unwanted local lockfile).
- Native mobile changes require a new build (fingerprint); never ship them through OTA.
- Keep `apps/*` and `packages/*` `"private": true` and retain the `@base/*` identity.

See also [`secrets.md`](./secrets.md) (common guidance) and each app's entry points
([`mobile/AGENTS.md`](./mobile/AGENTS.md), [`api/AGENTS.md`](./api/AGENTS.md)).
