# Fluxos-Chave — Contexto para IA

> Diagramas Mermaid dos fluxos centrais. Fonte: ADR-0003 (auth), ADR-0005 (ambientes/EAS),
> `@/shared/api` e `@/shared/session` (código). Convenções de erro/loading no fim.

## 1. Login e hidratação de sessão

```mermaid
sequenceDiagram
    participant UI as LoginScreen
    participant HK as useLoginForm/useLogin
    participant SV as AuthService
    participant API as apiClient (shared/api)
    participant BK as Backend
    participant ST as sessionManager (Jotai + SecureStore)

    UI->>HK: submit(credenciais)
    HK->>SV: login(credenciais)
    SV->>API: POST /api/v1/auth/login
    API->>BK: request
    BK-->>API: web {accessToken,user} | native {accessToken,refreshToken,user}
    API-->>SV: AuthTokens
    SV-->>HK: AuthTokens
    HK->>ST: setTokens(tokens)
    Note over ST: access → Jotai (memória)<br/>refresh → SecureStore (native) | cookie httpOnly (web)
    HK->>UI: successo
    Note over UI: navigation.replace('/') → grupo (app)
```

## 2. Atualização de sessão no boot (hydration)

```mermaid
flowchart TD
    A[AppProviders monta] --> B[SessionHydrator.hydrate]
    B --> D{Platform.OS === web?}
    D -- Sim --> CW[refresh via cookie httpOnly<br/>POST /api/v1/auth/refresh sem body]
    D -- Não --> C{Refresh token em SecureStore?}
    C -- Sim --> N[refresh via body { refreshToken }]
    C -- Não --> G
    CW --> E{Sucesso?}
    N --> E
    E -- Sim --> F[Armazena access em memória]
    E -- Não --> G[clear sessão]
    G --> H[Redireciona para /login]
    F --> I[App autenticado]
    B --> J[mark hydrated = true]
```

## 3. Refresh em 401 (single-flight + replay)

```mermaid
sequenceDiagram
    participant C as Componente/Hook
    participant API as apiClient
    participant SM as sessionManager
    participant SV as AuthService
    participant BK as Backend

    C->>API: request autenticada
    API->>BK: GET/POST (Bearer access)
    BK-->>API: 401
    API->>SM: refreshAccessToken()
    Note over SM: refreshPromise único (single-flight)
    SM->>SV: POST /api/v1/auth/refresh (skipAuthHeader)
    Note over SM: native → body { refreshToken } (SecureStore)<br/>web → sem body (cookie httpOnly)
    SV->>BK: refresh
    BK-->>SV: novos tokens
    SV-->>SM: tokens (rotação)
    SM->>API: novo access token
    API->>BK: **replay da requisição original** (uma vez)
    BK-->>API: 2xx
    API-->>C: dados
    Note over SM: falha definitiva → clear() sessão
```

## 4. Build, release e OTA por ambiente

```mermaid
flowchart LR
    subgraph ENV["Ambiente"]
        direction LR
        D[development<br/>EAS profile development<br/>sem channel / sem OTA]
        P[preview<br/>channel preview<br/>distribution internal]
        PR[production<br/>channel production<br/>store]
    end

    D -->|build local / eas build| DP["Dev build / simulação"]
    P -->|eas build --profile preview| PB["Preview build"]
    PB -->|eas update --channel preview| PU["OTA preview"]
    PR -->|eas build --profile production --auto-submit| PRB["Production build"]
    PRB -->|eas update --channel production| PRU["OTA production"]

    nativeChange["Mudança nativa (muda fingerprint)"] -->|exige| RN["novo build"]
    jsChange["Mudança JS/assets"] -->|mesmo fingerprint| OT["OTA"]
```

## 5. Logout

```mermaid
sequenceDiagram
    participant C as Componente/Hook
    participant HK as useLogout
    participant SV as AuthService
    participant API as apiClient
    participant BK as Backend
    participant ST as sessionManager

    C->>HK: logout()
    HK->>SV: logout()
    SV->>API: POST /api/v1/auth/logout (skipAuthRetry)
    API->>BK: revoga no backend
    BK-->>API: 204
    HK->>ST: clear() (limpa memória + SecureStore)
    Note over C: navigation.replace('/login') → grupo (auth)
```

## Convenções de erro e loading

- Visual de carregamento/vazio/erro usa os componentes do Design System:
  `LoadingState`, `EmptyState`, `ErrorState` (`@/shared/design-system`).
- Erros de API normalizados como `ApiError(message, status, { code, payload })`
  (`@/shared/api/errors.ts`); mensagem/código extraídos do corpo JSON quando presente.
- Respostas `204` retornam `undefined as T`.
- Erros de query capturados e reportados ao Sentry com `queryKey` **sanitizado**.
