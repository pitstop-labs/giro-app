# Fluxos-Chave da API (`apps/api`) — Contexto para IA

> Diagramas Mermaid dos fluxos centrais. Fonte: `src/modules/auth`, `src/modules/users`
> (código) e ADR-0003. Modelo de tokens e formato de erro no fim.

## Modelo de tokens

- **Access token**: JWT curto (default 15m) no header `Authorization: Bearer`, verificado pelo
  `authGuard`.
- **Refresh token**: UUID opaco, duração default 7 dias, com **transporte híbrido — cookie httpOnly
  OU body `{ refreshToken }`**:
  - **Web**: cookie httpOnly (`refresh_token`, `sameSite: lax`, path `/api/v1/auth`, `secure` em
    produção). `POST /api/v1/auth/refresh` sem body usa o cookie.
  - **Native**: envia `{ refreshToken }` no body (valor armazenado em SecureStore).
  - Precedência no servidor: **cookie primeiro**, body como fallback.
- **Rotação**: a cada refresh, o refresh token antigo é revogado e um novo é emitido (mesma
  família).
- **Persistência**: o banco armazena apenas SHA-256 do refresh token; o token em claro existe
  somente no transporte da sessão.
- **Detecção de reuse**: se um refresh token já revogado é usado novamente, **toda a família** é
  revogada.
- **Login/refresh web**: body contém `{ accessToken, user }`; o refresh token só vai no cookie
  HttpOnly. **Native sem `Origin`** continua recebendo `{ accessToken, refreshToken, user }`.

## 1. Login

```mermaid
sequenceDiagram
    participant C as Cliente (mobile/web)
    participant R as POST /api/v1/auth/login
    participant SV as AuthService
    participant REP as SessionRepository
    participant DB as Postgres

    C->>R: email + password
    R->>SV: login(credenciais)
    SV->>REP: findUserWithPassword(email)
    REP-->>SV: user (password hash)
    SV->>SV: argon2.verify(password ou hash fictício)
    SV->>REP: createSession(userId, refreshFamily)
    REP-->>SV: refreshToken (uuid)
    SV-->>R: { accessToken, refreshToken, user }
    alt browser (Origin presente)
        R-->>C: 200 + cookie + body { accessToken, user }
    else native (sem Origin)
        R-->>C: 200 + cookie + body { accessToken, refreshToken, user }
    end
```

## 2. Refresh híbrido (cookie OU body) com detecção de reuse

```mermaid
sequenceDiagram
    participant C as Cliente
    participant R as POST /api/v1/auth/refresh
    participant SV as AuthService
    participant REP as SessionRepository
    participant DB as Postgres

    alt web (sem body)
        C->>R: cookie refresh_token
    else native (body)
        C->>R: body { refreshToken }
    end
    R->>SV: refreshAccessToken(refreshToken)
    SV->>REP: findSessionByRefreshToken(token)
    REP-->>SV: session + user
    alt token já revogado (reuse)
        SV->>REP: revokeFamily(refreshFamily)
        SV-->>R: UnauthorizedError
        R-->>C: 401
    else token válido
        SV->>REP: transação: consumir sessão + criar hash nova
        SV-->>R: { accessToken, novo refreshToken }
    alt browser (Origin presente)
        R-->>C: 200 + novo cookie + body sem refreshToken
    else native (sem Origin)
        R-->>C: 200 + novo cookie + body com refreshToken
    end
    end
```

## 3. Logout

```mermaid
sequenceDiagram
    participant C as Cliente
    participant R as POST /api/v1/auth/logout
    participant SV as AuthService
    participant REP as SessionRepository

    C->>R: cookie refresh_token (web) ou body { refreshToken } (native)
    R->>SV: revokeTokens(refreshToken)
    SV->>REP: revokeSession(refreshToken)
    R-->>C: 204 (cookie limpo)
```

## 4. Usuários

```mermaid
flowchart LR
    A[POST /api/v1/users/register] --> V{email já existe?}
    V -- Sim --> E[ConflictError EMAIL_IN_USE]
    V -- Não --> H[argon2.hash + createUser]
    H --> OK[201 userResponse]

    B[PUT /api/v1/users/change-password<br/>authGuard] --> P[argon2.verify atual<br/>+ hash nova]
    P --> U[Transação: updateUserPassword<br/>+ revogar refresh sessions]
    U --> NO[204]
```

Senhas novas usam mínimo de 15 e máximo de 128 caracteres. Login aceita senhas legadas menores,
com limite de entrada de 128. Tentativas de login são limitadas por IP e por e-mail normalizado;
o identificador é armazenado como SHA-256 e a janela/quantidade são configuráveis.

## Convenções

- Toda rota de módulo vive sob o prefixo **`/api/v1`** (registrado via `app.register(..., { prefix })`
  no `build-app.ts`; as rotas declaram paths relativos).
- `GET /api/v1/auth/me` usa `authGuard` e retorna `userResponse`.
- Guardas vivem em `preHandler` nas rotas (`authGuard`), não nos handlers.
- Cookies de sessão apontam para `/api/v1/auth` (mesmo path do grupo de rotas de auth).
- **Formato de erro único**: toda resposta de erro é `{ code, message }`, produzida pela classe
  `ErrorHandler` (`src/shared/errors/error-handler.ts`) ligada no error-handler global.
