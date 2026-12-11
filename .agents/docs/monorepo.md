# Monorepo — Contexto para IA

> Estrutura do monorepo, workspaces e integração contínua. Fonte: root `package.json`,
> `package-lock.json`, `.github/workflows/ci.yml`, ADR-0002.

## Layout

```
giro-app/
├── .agents/          # documentação de contexto (comum + mobile/ + api/)
├── .github/workflows/ci.yml
├── apps/
│   ├── mobile/       # app React Native/Expo (@base/mobile)
│   └── api/          # backend Fastify (@base/api) — trazido como base
├── packages/
│   └── contracts/    # fonte de verdade única dos contratos (@base/contracts)
├── package.json      # workspaces + scripts root
└── package-lock.json # lockfile canônico (root-only)
```

## Workspaces (npm)

O root `package.json` declara:

```json
"workspaces": ["apps/*", "packages/*"]
```

- **Lockfile canônico na raiz** (`package-lock.json`). Não existem `package-lock.json` dentro de
  `apps/*`/`packages/*`.
- `npm install`/`npm ci` rodam **na raiz**; dependências são hoisted para a raiz
  `node_modules`.
- Cada workspace tem `"name": "@base/…"` (ex.: `@base/mobile`, `@base/api`, `@base/contracts`) e
  `"engines": { "node": ">=22" }`.

## Scripts root

| Script | Equivalente por workspace |
|---|---|
| `build:contracts` | `npm run build` (@base/contracts) |
| `dev:mobile` | `npm start` (@base/mobile) |
| `prepare:api` | start/wait for Docker services and apply API migrations |
| `dev:api` | `prepare:api` + contracts build + API dev server |
| `build:api` | `npm run build` (@base/api) |
| `lint:mobile` / `lint:api` | `npm run lint` |
| `typecheck:mobile` / `typecheck:api` | `npm run typecheck` / `type-check` |
| `test:mobile` / `test:api` | `npm test` |
| `validate:mobile` / `validate:api` | `npm run validate` |

> Os scripts usam `--workspace=@base/...`. Ex.: `npm run validate:api`.
> `dev:*`, `build:api`, `typecheck:*`, `test:*` e `validate:*` encadeiam `build:contracts` antes de
> rodar (o `dist` dos contratos precisa existir para tsc/metro resolver o pacote).

## CI (`.github/workflows/ci.yml`)

Três jobs:

1. **secret-scanning** — Gitleaks (todos).
2. **mobile** — `apps/mobile`: lint → typecheck → tests.
3. **api** — `apps/api`: Postgres/Redis services → `prisma generate` → lint → type-check →
   migrations → `test:ci` (todos os testes Vitest).

Ambos os jobs instalam na raiz (`npm ci --legacy-peer-deps`, `working-directory: .`) usando o
`package-lock.json` da raiz como `cache-dependency-path`.

## Contratos compartilhados (`packages/contracts`)

Fonte de verdade única e type-safe da comunicação front/back (`@base/contracts`). Separa os
schemas por domínio (`src/users.schema.ts`, `src/auth.schema.ts`) e os reexporta num barrel
(`src/index.ts`). **Não usa ts-rest** (ADR-0014 rejeitada): a API segue Fastify + zod e consome os
schemas diretamente; `apps/api` (schemas `auth`/`users`) e `apps/mobile` (login, sessão) importam
do mesmo pacote — se um contrato mudar, ambos devem mudar juntos.

- O pacote emite `dist/` (`npm run build:contracts`) e os `exports`/`main`/`types` apontam para
  `dist` — necessário para o build (`tsc`) do `apps/api`. Dev (tsx/metro) lê o `dist` normalmente.
- `prepare` reconstrói o `dist` no `npm install`; os scripts root e os `pre*` dos apps já encadeiam
  o build dos contratos (veja a tabela de scripts).

## Convenções

- Instalar/atualizar dependências sempre na raiz; nunca rodar `npm install` dentro de um
  workspace (gera lockfile local indesejado).
- Mudanças nativas no mobile exigem novo build (fingerprint) — nunca via OTA.
- Manter `apps/*` e `packages/*` com `"private": true` e identidade `@base/*`.

Veja também: [`secrets.md`](./secrets.md) (comum) e os pontos de entrada por app
([`mobile/AGENTS.md`](./mobile/AGENTS.md), [`api/AGENTS.md`](./api/AGENTS.md)).
