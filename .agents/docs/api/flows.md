# Key API Flows (`apps/api`) — AI Context

> Mermaid diagrams of the core flows. Sources: `src/modules/auth`, `src/modules/users` (code), and
> ADR-0003. Token model and error format are described below.

## Token model

- **Access token**: short-lived JWT (15m default) in the `Authorization: Bearer` header, verified
  by `authGuard`. Its `sid` identifies an unexpired, unrevoked session belonging to an active user;
  the guard checks that session in the database and verifies it belongs to the token subject on each protected request. Revoking or rotating the
  session immediately invalidates its access token. Access tokens issued without `sid` are rejected;
  clients must refresh or sign in again.

- **Refresh token**: opaque UUID, 7-day default lifetime, with **hybrid transport — httpOnly cookie
  OR body `{ refreshToken }`**:
  - **Web**: httpOnly cookie (`refresh_token`, `sameSite: lax`, path `/api/v1/auth`, `secure` in
    production). `POST /api/v1/auth/refresh` without a body uses the cookie.
  - **Native**: sends `{ refreshToken }` in the body (value stored in SecureStore).
  - Server precedence: **cookie first**, body as fallback.
- **Rotation**: each refresh revokes the old refresh token and issues a new one in the same family.
- **Persistence**: the database stores only the refresh token's SHA-256 hash; plaintext exists only
  in session transport.
- **Reuse detection**: if a revoked refresh token is used again, **the entire family** is revoked.
- **Web login/refresh**: body contains `{ accessToken, user }`; refresh token is sent only in the
  HttpOnly cookie. **Native clients without `Origin`** still receive
  `{ accessToken, refreshToken, user }`.

## Email verification and password recovery

Authenticated users request and confirm email verification through `POST /auth/verifications` and
`POST /auth/verifications/confirm`. Password recovery uses `POST /auth/password-recovery` and
`POST /auth/password-recovery/confirm`; eligible users have an active account, a verified email,
and a password. Codes are stored as hashes in Redis, expire after ten minutes, and have a resend
cooldown and attempt limit. A successful password reset updates the password and revokes active
sessions in a database transaction. A subsequent Redis cleanup failure is logged without reversing or misreporting the committed result. Delivery uses Mailgun.

## 1. Login

```mermaid
sequenceDiagram
    participant C as Client (mobile/web)
    participant R as POST /api/v1/auth/login
    participant SV as AuthService
    participant REP as SessionRepository
    participant DB as Postgres

    C->>R: email + password
    R->>SV: login(credentials)
    SV->>REP: findUserWithPassword(email)
    REP-->>SV: user (password hash)
    SV->>SV: argon2.verify(password or dummy hash)
    SV->>REP: createSession(userId, refreshFamily)
    REP-->>SV: refreshToken (uuid)
    SV-->>R: { accessToken, refreshToken, user }
    alt browser (Origin present)
        R-->>C: 200 + cookie + body { accessToken, user }
    else native (no Origin)
        R-->>C: 200 + cookie + body { accessToken, refreshToken, user }
    end
```

## 2. Hybrid refresh (cookie OR body) with reuse detection

```mermaid
sequenceDiagram
    participant C as Client
    participant R as POST /api/v1/auth/refresh
    participant SV as AuthService
    participant REP as SessionRepository
    participant DB as Postgres

    alt web (no body)
        C->>R: cookie refresh_token
    else native (body)
        C->>R: body { refreshToken }
    end
    R->>SV: refreshAccessToken(refreshToken)
    SV->>REP: findSessionByRefreshToken(token)
    REP-->>SV: session + user
    alt token already revoked (reuse)
        SV->>REP: revokeFamily(refreshFamily)
        SV-->>R: UnauthorizedError
        R-->>C: 401
    else valid token
        SV->>REP: transaction: consume session + create new hash
        SV-->>R: { accessToken, new refreshToken }
    alt browser (Origin present)
        R-->>C: 200 + new cookie + body without refreshToken
    else native (no Origin)
        R-->>C: 200 + new cookie + body with refreshToken
    end
    end
```

## 3. Logout

```mermaid
sequenceDiagram
    participant C as Client
    participant R as POST /api/v1/auth/logout
    participant SV as AuthService
    participant REP as SessionRepository

    C->>R: cookie refresh_token (web) or body { refreshToken } (native)
    R->>SV: revokeTokens(refreshToken)
    SV->>REP: revokeSession(refreshToken)
    R-->>C: 204 (cookie cleared)
```

## 4. Users

```mermaid
flowchart LR
    A[POST /api/v1/users/register] --> V{email already exists?}
    V -- Yes --> E[ConflictError EMAIL_IN_USE]
    V -- No --> H[argon2.hash + createUser]
    H --> OK[201 userResponse]

    B[PUT /api/v1/users/change-password<br/>authGuard] --> P[argon2.verify current<br/>+ hash new]
    P --> U[Transaction: updateUserPassword<br/>+ revoke refresh sessions]
    U --> NO[204]
```

Passwords for registration, login, password change, and recovery must contain 8–128 characters,
an uppercase letter, a number, and a special character. Login attempts are rate-limited by IP and
normalized email; the identifier is stored as SHA-256 and the window/limit are configurable.

## Conventions

- Every module route uses the **`/api/v1`** prefix (registered via
  `app.register(..., { prefix })` in `build-app.ts`; routes declare relative paths).
- `GET /api/v1/auth/me` uses `authGuard` and returns `userResponse`.
- Guards are applied in route `preHandler` (`authGuard`), not in handlers.
- Session cookies use `/api/v1/auth` (the auth route group's path).
- **Unified error format**: every error response is `{ code, message }`, produced by
  `ErrorHandler` (`src/shared/errors/error-handler.ts`) registered as the global error handler.
