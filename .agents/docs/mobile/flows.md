# Key Flows — AI Context

> Diagramas Mermaid dos fluxos centrais. Fonte: ADR-0003 (auth), ADR-0005 (ambientes/EAS),
> `@/shared/api` and `@/shared/session` (code). Error/loading conventions are at the end.

## 1. Login and session hydration

```mermaid
sequenceDiagram
    participant UI as LoginScreen
    participant HK as useLoginForm/useLogin
    participant SV as AuthService
    participant API as apiClient (shared/api)
    participant BK as Backend
    participant ST as sessionManager (Jotai + SecureStore)

    UI->>HK: submit(credenciais)
    HK->>SV: login(credentials)
    SV->>API: POST /api/v1/auth/login
    API->>BK: request
    BK-->>API: web {accessToken,user} | native {accessToken,refreshToken,user}
    API-->>SV: AuthTokens
    SV-->>HK: AuthTokens
    HK->>ST: setTokens(tokens)
    Note over ST: access → Jotai (memory)<br/>refresh → SecureStore (native) | cookie httpOnly (web)
    HK->>UI: successo
    Note over UI: navigation.replace('/') → grupo (app)
```

## 2. Session refresh on boot (hydration)

```mermaid
flowchart TD
    A[AppProviders mounts] --> B[SessionHydrator.hydrate]
    B --> D{Platform.OS === web?}
    D -- Yes --> CW[refresh via httpOnly cookie<br/>POST /api/v1/auth/refresh without body]
    D -- No --> C{Refresh token in SecureStore?}
    C -- Yes --> N[refresh via body { refreshToken }]
    C -- No --> G
    CW --> E{Sucesso?}
    N --> E
    E -- Yes --> F[Store access token in memory]
    E -- No --> G[clear session]
    G --> H[Redirect to /login]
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
    Note over SM: single refreshPromise (single-flight)
    SM->>SV: POST /api/v1/auth/refresh (skipAuthHeader)
    Note over SM: native → body { refreshToken } (SecureStore)<br/>web → no body (httpOnly cookie)
    SV->>BK: refresh
    BK-->>SV: novos tokens
    SV-->>SM: tokens (rotation)
    SM->>API: new access token
    API->>BK: **replay the original request** (once)
    BK-->>API: 2xx
    API-->>C: dados
    Note over SM: definitive failure → clear() session
```

## 4. Build, release, and OTA by environment

```mermaid
flowchart LR
    subgraph ENV["Environment"]
        direction LR
        D[development<br/>EAS profile development<br/>sem channel / sem OTA]
        P[preview<br/>channel preview<br/>distribution internal]
        PR[production<br/>channel production<br/>store]
    end

    D -->|build local / eas build| DP["Dev build / simulator"]
    P -->|eas build --profile preview| PB["Preview build"]
    PB -->|eas update --channel preview| PU["OTA preview"]
    PR -->|eas build --profile production --auto-submit| PRB["Production build"]
    PRB -->|eas update --channel production| PRU["OTA production"]

    nativeChange["Native change (changes fingerprint)"] -->|requires| RN["new build"]
    jsChange["JS/assets change"] -->|same fingerprint| OT["OTA"]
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
    HK->>ST: clear() (clear memory + SecureStore)
    Note over C: navigation.replace('/login') → (auth) group
```

## Error and loading conventions

- Loading/empty/error UI uses the Design System components:
  `LoadingState`, `EmptyState`, `ErrorState` (`@/shared/design-system`).
- API errors are normalized as `ApiError(message, status, { code, payload })`
  (`@/shared/api/errors.ts`); message/code extracted from the JSON body when present.
- `204` responses return `undefined as T`.
- Query errors are captured and reported to Sentry with a **sanitized** `queryKey`.
