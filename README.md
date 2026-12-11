# Giro APP

Aplicativo Giro construído sobre a plataforma deste monorepo: **React Native + Expo SDK 57**,
backend **Fastify** e contratos compartilhados. A estrutura e os padrões de desenvolvimento do
boilerplate foram mantidos.

| Camada | Diretório | Workspace | Stack |
|---|---|---|---|
| App mobile | `apps/mobile` | `@base/mobile` | React Native 0.86, Expo SDK 57, Expo Router, TanStack Query, Jotai, NativeWind |
| API | `apps/api` | `@base/api` | Fastify 5, TypeScript strict, Prisma/PostgreSQL, Redis, Argon2, Zod 4 |
| Contratos | `packages/contracts` | `@base/contracts` | Zod — fonte de verdade única dos contratos front/back |

## Estrutura

```
├── apps/
│   ├── mobile/   # React Native/Expo (@base/mobile)
│   └── api/      # Fastify (@base/api)
├── packages/
│   └── contracts/  # fonte de verdade única dos contratos APP ↔ API (zod)
├── .agents/      # documentação de contexto p/ IA (comum, mobile/, api/)
├── .github/      # CI (secret-scanning + mobile + api)
└── package.json  # workspaces npm ["apps/*","packages/*"] — lockfile na raiz
```

## Começando

```bash
npm install          # na raiz — instala todos os workspaces (lockfile único na raiz)
npm run dev:api      # prepara Docker/migrations e roda a API (apps/api)
npm run dev:mobile   # Expo dev server (apps/mobile)
```

Validação por workspace: `npm run validate:mobile` e `npm run validate:api`
(lint → typecheck → testes). Em CI, a API roda apenas smoke/unit (`test:ci`,
sem precisar de Docker).

Infra local (API): `npm run prepare:api` sobe e aguarda Postgres/Redis saudáveis, depois aplica
migrations pendentes. `npm run dev:api` executa essa preparação automaticamente. Detalhes em
[`apps/api/README.md`](apps/api/README.md).

## Documentação de contexto

- [`AGENTS.md`](AGENTS.md) — entry point para agentes de IA e regras globais do monorepo.
- `.agents/monorepo.md` — workspaces, scripts root e CI.
- `.agents/decisions.md` + `.agents/adrs/` — ADRs (fonte de verdade; em conflito, a ADR vence).
- `.agents/mobile/google-login-environments.md` — configuração OAuth Google para cada ambiente.
- `apps/mobile/README.md` e `apps/api/README.md` — guias de cada app.

## Identidade e configuração do Giro

O projeto mantém os workspaces `@base/mobile`, `@base/api` e `@base/contracts`, conforme o padrão
do monorepo. Os identificadores do app já têm defaults para development, preview e production;
configure os endpoints e integrações de cada ambiente antes de gerar builds ou publicar:

| Onde | Configuração atual | Próximo passo |
|---|---|---|
| `apps/mobile/app.config.ts` e `apps/mobile/eas.json` | nome `Giro`, slug/scheme `giro`; base padrão `com.pitstoplabs.giroapp`; URLs de preview e produção são placeholders | Definir URLs de preview e produção |
| `apps/mobile/app.config.ts` | projeto EAS vinculado a `@pitstoplabs/giro`; `PLACEHOLDER_ORG` e `PLACEHOLDER_PROJECT` para Sentry | Configurar Sentry, se usada |
| `apps/api/.env` | conexão local usa Postgres e Redis; segredos JWT precisam ser definidos | Criar `.env` a partir de `.env.example` e gerar segredos locais |
| `apps/api/docker-compose.yml` | containers, usuário e banco usam `base` | Ajustar apenas se houver colisão com outros ambientes locais |

Antes de publicar, procure placeholders e identidades genéricas que ainda precisem de configuração:

```bash
grep -rin "PLACEHOLDER\|PREVIEW_API_URL\|PRODUCTION_API_URL" . --exclude-dir=node_modules --exclude-dir=.git
```

Confira os resultados e configure os valores necessários para cada ambiente. Os nomes `@base/*`
são parte do padrão atual dos workspaces e não devem ser renomeados sem atualizar as instruções
do monorepo e os consumidores dos contratos.

## Registro de decisões

Decisões arquiteturais em `.agents/decisions.md`. A ADR-0014 sobre ts-rest foi **rejeitada**;
os contratos vivem em `@base/contracts` e são consumidos por `apps/api` e `apps/mobile`.
