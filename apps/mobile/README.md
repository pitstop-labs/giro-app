# Giro Mobile (`@base/mobile`)

App mobile **React Native + Expo SDK 57** deste monorepo. Redeve orientação global do
[`AGENTS.md`](../../AGENTS.md) na raiz e da documentação em
[`.agents/mobile/`](../../.agents/mobile/), e segue o Skill
[`web-to-react-native`](../../.opencode/skills/web-to-react-native/SKILL.md) para conversões
Web → RN.

## Stack

- **Expo SDK 57** (React Native 0.86, React 19.2) com **Expo Router** (roteamento por arquivos) e
  **typed routes** habilitado.
- **TanStack Query** (estado de servidor), **Jotai** (estado global), **React Hook Form + Zod**
  (formulários), **NativeWind** (estilos), **Expo SecureStore** (refresh token).
- **Storybook** (on-device) e **vitest** + `@testing-library/react-native` (testes).

## Estrutura

```
src/
├── app/        # Expo Router (rotas)
└── modules/    # por domínio (auth, home, history, settings)
    └── <domínio>/
        ├── screens/    # NomeScreen
        ├── hooks/      # useNome
        ├── services/   # NomeService
        └── schemas/    # nomeSchema (Zod)
└── shared/     # transversal (api, design-system, observability, session, …)
```

Regras: `modules → shared` (shared nunca importa modules); sem pastas técnicas globais
(`src/screens`, `src/components` não existem); Screens finas (sem negócio, sem `fetch`
direto — só via `@/shared/api`).

## Começando

```bash
npm install              # na raiz do monorepo (não rode dentro de apps/mobile)
npm run dev:mobile       # na raiz, ou `npx expo start` aqui
```

- App local espera a API em `http://localhost:3000` (`EXPO_PUBLIC_API_URL`, ver
  [`app.config.ts`](app.config.ts) e [`.env.example`](.env.example) — default em `development`).
- Web: `npm run web`; iOS/Android: `npx expo run:ios|android` (dev build, não Expo Go, para a
  stack atual).

Validação: `npm run validate` (lint → typecheck → testes).

## Ambientes e build (EAS)

Perfis em `eas.json`: **development** (local), **preview** (canal `preview`,
distribuição interna) e **production** (canal `production`, loja).
`runtimeVersion: fingerprint` — mudança nativa exige novo build; JS/assets vão por OTA no canal
correto. Nunca enviar mudança nativa via OTA.

## Configuração de identidade do Giro

Este app foi adaptado do boilerplate para o Giro. Antes de distribuir, configure os valores
próprios do produto:

- `app.config.ts`: nome `Giro`, slug e scheme `giro`; a base de identificadores padrão é
  `com.pitstoplabs.giroapp`. `APP_BUNDLE_IDENTIFIER_BASE` é um override opcional.
- `eas.json`: URLs `PREVIEW_API_URL`/`PRODUCTION_API_URL` (placeholders). O projeto EAS já está
  vinculado em `app.config.ts`.
- Sentry/PostHog: `EXPO_PUBLIC_SENTRY_DSN` (opcional), `PLACEHOLDER_ORG`/`PLACEHOLDER_PROJECT`
  (plugin), `EXPO_PUBLIC_POSTHOG_KEY` (reservado).
- Login Google nativo: configure Google Auth Platform e IDs por ambiente antes de criar o build:
  1. Selecione o projeto Google Cloud, configure **Branding** e **Audience** e inclua os e-mails
     de teste se a audiência estiver em modo de teste.
  2. Crie um cliente OAuth **Web**; use seu ID público em
     `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` no app e em `GOOGLE_OAUTH_CLIENT_IDS` na API. A API aceita
     uma lista separada por vírgulas para os audiences de cada ambiente.
  3. Crie um cliente OAuth **Android** para cada package e SHA-1 de assinatura. Os packages atuais
     sem `APP_BUNDLE_IDENTIFIER_BASE` são `com.pitstoplabs.giroapp.dev` (development),
     `com.pitstoplabs.giroapp.preview` (preview) e `com.pitstoplabs.giroapp` (production). Obtenha
     o SHA-1 da credencial EAS que assina cada build; não reutilize o SHA-1 de outro ambiente.
  4. Crie um cliente OAuth **iOS** para cada Bundle ID, com os mesmos identificadores dos itens
     anteriores. O Bundle ID development é `com.pitstoplabs.giroapp.dev`. Informe o ID em
     `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`; o scheme reverso é gerado pelo plugin. Configure os IDs
     públicos no ambiente EAS correspondente e localmente em `.env` não versionado.
  5. Gere novos builds nativos de development/preview para testar com uma conta permitida e API
     configurada. Antes de distribuição pública, conclua a verificação OAuth do Google e confira
     a diretriz 4.8 da App Store. IDs ausentes ocultam o botão e a API sem audiences responde
     indisponível. Nunca use client secret no app.
- Antes de publicar, confira os placeholders e valores herdados listados no
  [README raiz](../../README.md#identidade-e-configuração-do-giro).

Sempre rode `npm run validate` antes de concluir mudanças em `apps/mobile`.
