# Build e distribuição (EAS) — Fluxo operacional

Este documento descreve como gerar e distribuir builds dos ambientes **Development**, **Preview** e **Production** usando EAS Build / EAS Submit / EAS Update, e a estratégia de OTA.

> Passos manuais (requerem contas/credenciais) não são executados por CI aqui — estão documentados para operação. Use placeholders marcados com `...` / `PLACEHOLDER_*`.

## Pré-requisitos

1. **Expo CLI / EAS CLI** — `npm i -g eas-cli` (ou use `npx eas-cli`).
2. **Login Expo**: `eas login` (conta com acesso ao projeto).
3. **Vincular projeto**: o projeto EAS e o `updates.url` são configurados em `app.config.ts`; se usar outro projeto, atualize `extra.eas.projectId` e `updates.url` juntos.
4. **Credenciais de assinatura**: `eas credentials` — gerencia Apple (provisioning/certificados) e Android (keystore). Rode antes do primeiro build de cada plataforma.
5. **Secrets EAS** (opcionais, públicos não precisam): `eas secret:create --name SENTRY_AUTH_TOKEN --value ...`.
6. **`APP_BUNDLE_IDENTIFIER_BASE`** — override opcional da base reverse-domain. O padrão do Giro é `com.pitstoplabs.giroapp`; os sufixos `.dev` e `.preview` são aplicados automaticamente. Pode ir em `.env.local` (local) ou como variável por profile no `eas.json`.

## Perfis (definidos em `eas.json`)

| Profile | Uso | Distribution | Channel | Identificadores |
|---|---|---|---|---|
| `development` | Dev client local | internal | — (sem updates) | bundle configurado + `.dev` |
| `preview` | QA/validação | internal | `preview` | bundle configurado + `.preview` |
| `production` | Publicação nas lojas | store | `production` | bundle configurado |

Cada perfil define `EXPO_PUBLIC_ENV` e a `EXPO_PUBLIC_API_URL` correspondente.

## 1. Build Development (MOB-051/052)

```bash
# build de desenvolvimento (dev client) — valida também a infra de build remota
eas build --profile development --platform ios
eas build --profile development --platform android

# ou rodar localmente (sem EAS) para iterar rápido
npx expo start --dev-client
```

> Depois de instalar o dev client, o app abre via `expo start` + deep link do dev menu.

## 2. Build Preview (MOB-053)

```bash
# iOS — distribuição interna / TestFlight (EAS Submit)
eas build --profile preview --platform ios
eas submit --platform ios --profile preview

# Android — APK/AAB para distribuição interna (ou Play Internal Testing)
eas build --profile preview --platform android
```

Segue o binário para testadores/Play Console como preferir (ver MOB-055/056).

## 3. Build + publicação Production (MOB-054/057)

```bash
# gera e envia para a loja
eas build --profile production --platform all --auto-submit

# alternativamente, submeter manualmente o build mais recente
eas submit --platform all --profile production

# Android Play Internal Testing (alternativa/estágio antes da release aberta)
eas build --profile production --platform android
# fazer upload do AAB no Play Console → Testing → Internal testing
```

- `appVersionSource: "remote"` no `eas.json` — EAS gerencia `version`/`buildNumber`/`versionCode` automaticamente.
- iOS TestFlight: `eas submit --platform ios` envia e publica no TestFlight para revisão → App Store.

## 4. OTA Updates (MOB-058)

Estratégia usando `expo-updates` + channels + runtime version por fingerprint.

### Runtime version

- `"runtimeVersion": { "policy": "fingerprint" }` em `app.config.ts`.
- O fingerprint é recalculado quando muda código nativo/JS/aplicável.
- **Mudanças nativas** (novo módulo native, mudança de config nativa, bump de RN/sdk) → o fingerprint muda → **exige novo build**; NÃO pode ir via OTA.
- **Mudanças de JS/assets** (bump de hook, lógica de tela, strings, formas/tamanhos) → mesmo fingerprint → **podem ir via OTA**.

### Channels (isolamento preview vs production)

- `preview` build → canal `preview`; `production` build → canal `production`.
- Publicação de update para um canal só afeta esse canal — **preview nunca atualiza production** e vice-versa.

```bash
# publicar update JS para o canal preview
eas update --channel preview --message "..."

# publicar para o canal production
eas update --channel production --message "..."
```

> Sempre confira o canal correto antes do `eas update`. Updates não sobem o fingerprint; se houver mudança nativa, use build novo + update novo.

### Boas práticas

- Updates de produção: publique após teste no `preview`.
- Habilite rollback fácil publicando um update anterior ou build.
- `fallbackToCacheTimeout: 0` e `enabled` somente fora de development (`app.config.ts`).

## Checklist operacional

- [ ] `eas login` e projeto vinculado (`eas init`)
- [ ] Credenciais de assinatura configuradas (`eas credentials`)
- [ ] Identificadores Expo conferidos (base padrão ou override)
- [ ] Builds de dev, preview e production validados por plataforma
- [ ] TestFlight / Play Internal Testing publicados no fluxo preview
- [ ] Publicação production (`--auto-submit`) executada
- [ ] Channels `preview`/`production` isolados e testados no OTA
