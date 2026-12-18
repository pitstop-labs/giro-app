# API Secrets (`apps/api`)

> API-specific secrets rules. These complement the [common secrets guide](../secrets.md) and
> ADR-0012. These are **mandatory**; never introduce real secrets in code.

## Sensitive values (never in code)

- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — load from the environment (minimum 32 characters).
- Database (`DATABASE_URL`) and Redis (`REDIS_URL`) credentials; user passwords.
- `MAILGUN_API_KEY` — optional email delivery credential, loaded from the environment. Configure it
  together with `MAILGUN_DOMAIN` and `MAILGUN_FROM`; `MAILGUN_REGION` defaults to `us` and also
  accepts `eu` and `au`. Without the configuration, Mailgun delivery is unavailable.
- `REDIS_PASSWORD` and `POSTGRES_PASSWORD` in `docker-compose.yml` (development values only), plus
  `POSTGRES_USER`/`POSTGRES_DB`.

## Per-environment handling

- `.env.example` — public, committed **template** with placeholders/examples (never real values).
- `.env`, `.env.local`, `.env.production` — **never commit** (`.gitignore`).
- `.env.test` — test values (mocked); ensure it contains **no** real production credentials.
- The Zod schema (`envSchema`) requires and validates variables at boot; invalid environment →
  `process.exit(1)`.

## Safe logging

- Pino logger redacts these paths: `authorization`, `cookie`, `set-cookie`, `access_token`,
  `refresh_token`, `password`, `token`, `secret`.
- Never log login/refresh payloads or raw authorization headers.
- Do not use `console.log` for sensitive backend data; rely on pino redaction.

## Auditing and commit protection

- CI runs **Gitleaks** (`.github/workflows/ci.yml`).
- Before release, check `git status`/diff to ensure `.env`/`.env.test` are not exposed.
- `getEnv`/`loadEnv` must never write values back to source.

See [`limits.md`](./limits.md) for the consolidated list of forbidden patterns.
