# Limites e Anti-Patterns — Contexto para IA

> Lista exaustiva de padrões **proibidos**. Consolida `mobile-playbook.md`, `navigation.md`,
> `lists-performance.md`, `secrets.md`, `quality-dx.md` e as ADRs correspondentes.
> Se um padrão aqui viola uma ADR, **a ADR vence** — e proponha nova ADR antes de mudar a arquitetura.

## Arquitetura modular

- ❌ Diretórios técnicos globais (`src/screens`, `src/components`, `src/hooks` globais).
- ❌ `shared` importar `modules` (quebra `modules → shared`).
- ❌ Importar implementação interna de outro módulo em vez do barrel `index.ts`.
- ❌ Mover código para `shared` por reuso futuro especulativo (só com ≥ 2 consumidores reais
  ou infraestrutura transversal).
- ❌ Pastas vazias.
- ❌ `export default` (só named exports; exceção: arquivos de rota do Expo Router exigidos pelo framework).

## Camadas

- ❌ Regra de negócio em `Screen`.
- ❌ Chamada direta à API / `fetch` em componente visual ou `Screen` (só via `@/shared/api` `apiClient`).
- ❌ `fetch` direto fora do `apiClient` (config, tokens, retry, telemetria centralizados).
- ❌ Service importando componentes React.
- ❌ API client conhecendo domínios específicos.

## Estado

- ❌ Jotai para cache de servidor (papel do TanStack Query).
- ❌ Carregar dataset inteiro sem paginação (use `useInfiniteQuery` + `onEndReached`).

## Autenticação e segredos

- ❌ Persistir access token (só memória/Jotai).
- ❌ Refresh token em AsyncStorage ou env vars (só Expo SecureStore/`secureStore`).
- ❌ `console.log`/`console.debug` com payload de backend que possa conter dados sensíveis
  (use `safeLog` de `@/shared/observability`).
- ❌ Commitar `.env`, chaves privadas, keystores (`*.pem`, `.p8`, `.p12`, `.jks`, `.key`),
  credenciais de DB, tokens administrativos, `SENTRY_AUTH_TOKEN`, `client_secret` OAuth.

## Navegação e nativa

- ❌ `useSafeAreaInsets()` disperso quando `SafeAreaScreen` resolve o caso.
- ❌ `KeyboardAvoidingView` com offset fixo em chats (estratégia própria).
- ❌ Deep links para caminhos fora da allowlist (`/`, `/login`, `/settings`).
- ❌ Simular drag com `onScroll`/`onTouchMove` em vez de gesture recognizers nativos.
- ❌ Guard de autenticação em `Screen` (fica nos layouts de grupo).

## Listas

- ❌ `ScrollView` com centenas/milhares de itens.
- ❌ `keyExtractor` baseado em `index`.
- ❌ Itens de lista pesados (animações/imagens grandes) sem memoização em listas longas.
- ❌ Estilos/funções re-criados a cada render dentro de itens quando afeta performance.

## Build / OTA

- ❌ Mudança nativa via OTA (mudança de fingerprint exige novo build).
- ❌ Publicar update no canal errado (preview/production são isolados).

## Skill e IA (ADR-0008)

- ❌ A Skill não substitui decisões arquiteturais humanas — orienta e valida.
- ❌ Não contradizer ADRs em silêncio; em conflito, a ADR vence.
- ❌ HTML web em JSX mobile (usar primitivas nativas e Design System).
- ❌ Ignorar os guardrails MOB-129..137 e os critérios de `evals/`.

## Fluxo de trabalho

- Manter `cd apps/mobile && npm run validate` verde (lint → typecheck → testes) antes de concluir.
- Novo comportamento nativo/config → proponha nova ADR (ver [`decisions.md`](../decisions.md)).
