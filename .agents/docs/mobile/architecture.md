# Arquitetura da Plataforma Mobile — Contexto para IA

> Deepens the common [`.agents/AGENTS.md`](../AGENTS.md) index and the root
> [AGENTS.md](../../AGENTS.md). Everything here traces to the ADRs and checks
> against the code in `apps/mobile/src/`. The original `docs/architecture/` guides were
> consolidated into this folder and the ADR texts are archived in git history.

## Layout de código (como está construído)

Fluxo canônico: `Screen → Hooks/Controllers → Services/Use Cases → shared/api → Backend`.

```mermaid
flowchart LR
    subgraph M["src/modules/<dominio>"]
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

### `src/modules/` (existentes no código)

| Módulo     | Conteúdo                                                                                                                                                         |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `auth`     | hooks (`useLogin`, `useLoginForm`, `useLogout`), `schemas/loginSchema`, `screens/LoginScreen`, `services/AuthService`, `types/auth`, `bootstrap.ts`, `__tests__` |
| `home`     | `screens/HomeScreen`                                                                                                                                             |
| `history`  | `components/HistoryRow`, `screens/HistoryScreen` (lista virtualizada de referência, 500 itens)                                                                   |
| `settings` | `screens/SettingsScreen`                                                                                                                                         |

Documentados como futuros: `user`, `chat` (ver ADR-0006).

### `src/shared/` (subpastas reais)

`api` · `components/form` · `components/keyboard` (`KeyboardScreen`) ·
`components/list` (`ListScreen`, `DataList`/FlashList) · `components/safe-area` (`SafeAreaScreen`) ·
`config` · `design-system` (tokens + componentes) · `hooks` (`useZodForm`) · `navigation`
(`router`, `deepLinks`) · `observability` (`sentry`, `sanitize`, `safeLog`, `reporter`) ·
`providers` (`AppProviders`) · `query` (`queryClient`) · `session` (`secureStore`,
`sessionStorage`) · `state` (`sessionAtom`, `sessionManager`, `useSession`) · `utils` (`cn`).

### Responsabilidades por camada

| Camada             | Responsabilidade                                      | Proibido                                              |
| ------------------ | ----------------------------------------------------- | ----------------------------------------------------- |
| Screen             | Renderizar UI e delegar ao hook                       | Regra de negócio; chamada direta à API                |
| Hooks/Controllers  | Coordenar estado e comportamento da UI                | Regras de domínio complexas; acesso direto ao `fetch` |
| Services/Use Cases | Encapsular chamadas, regras e integrações             | Importar componentes React                            |
| API Client         | Transporte HTTP, headers, erros, tokens, cancelamento | Conhecer domínios específicos                         |

Direção de dependência: `modules → shared`; `shared` **nunca** importa de módulos.

## Estado

| Tipo               | Solução                                                                  |
| ------------------ | ------------------------------------------------------------------------ |
| Local              | `useState` / `useReducer`                                                |
| Servidor/cache     | TanStack Query (queries, mutations, `useInfiniteQuery` + `onEndReached`) |
| Global client-side | Jotai (`sessionAtom`) — **nunca** cache de servidor                      |
| Formulários        | React Hook Form + Zod (`useZodForm`, schemas em `schemas/`)              |

Defaults do `queryClient` (`@/shared/query`): retry 1, `staleTime` 30s, `gcTime` 5min,
`refetchOnWindowFocus` false; mutations retry 0. Erros reportados ao Sentry com `queryKey` sanitizado.

## Navegação e nativa (ADR-0010)

- `SafeAreaProvider` uma vez no root layout; telas usam `SafeAreaScreen`.
- `KeyboardScreen` = KeyboardAvoidingView + ScrollView + SafeAreaScreen; iOS `behavior="padding"`,
  Android sem `behavior`; `keyboardShouldPersistTaps="handled"`. Chats: estratégia própria.
- Helper `navigation` (`@/shared/navigation`): `push`, `replace` (auth/logout), `back`, `present`.
- Deep links: scheme `giro`, `parseDeepLink` + `useDeepLink`, **allowlist** (`/`, `/login`, `/settings`).
- Gestures: `GestureHandlerRootView` na raiz; RN Gesture Handler + Reanimated; `Sheet` é referência.

## Listas (ADR-0011)

- Pequenas/finitas: `ScrollView`/`ListScreen`. Longas/datasets/chats: `DataList` (FlashList).
- Paginação `useInfiniteQuery`; `keyExtractor` estável (id, nunca index); `renderItem` memoizado.
- FlashList v2 auto-mede (sem `estimatedItemSize`); `getItemType`/`overrideItemLayout` p/ alturas variáveis.

## Ambientes (ADR-0005)

| Ambiente    | EAS profile   | Channel      | Identificador   |
| ----------- | ------------- | ------------ | --------------- |
| Development | `development` | —            | configured bundle base + `.dev` |
| Preview     | `preview`     | `preview`    | configured bundle base + `.preview` |
| Production  | `production`  | `production` | configured bundle base |

`runtimeVersion: {policy: 'fingerprint'}` → mudança nativa = novo build; JS/assets = OTA.
Canais isolados. `EXPO_PUBLIC_ENV` resolve o ambiente.
