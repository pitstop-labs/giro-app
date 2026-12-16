# Secrets and sensitive data — Context for AI

> Source: ADR-0012 and the original secrets guide (épico 17). Rules are **hard**; never introduce
> a secret or a sensitive log.

## What may exist in the bundle

Only **public**, non-sensitive data is embedded in the binary:

- `EXPO_PUBLIC_*` — public environment variables (the `EXPO_PUBLIC_` prefix is inlined into the
  bundle by Expo). E.g. `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_ENV`, `EXPO_PUBLIC_SENTRY_DSN`,
  `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_ALGOLIA_APP_ID`.
- Public identifiers (app IDs, slugs, bundle identifiers, public keys such as public Firebase
  config).
- `app.config.ts` / `eas.json` may contain **placeholders** (`PLACEHOLDER_*`) that are never
  filled with real values in code.

## What must stay on the backend

Never present in the client. They live on the backend, on the build server (EAS secrets), or in a
secrets manager:

- Private keys (`.pem`, `.p8`, `.p12`, `.jks`, `.key`, `.mobileprovision`).
- Build signing secrets (Android keystore, iOS provisioning).
- Database credentials.
- Admin tokens and `SENTRY_AUTH_TOKEN` (only on the build server via an EAS secret).
- Internal API secrets / server access.
- OAuth `client_secret` (kept on the backend; the app only stores session tokens).

## Where to store session on the client

- **Access token** → memory (Jotai), never persisted.
- **Refresh token** → `expo-secure-store` (`@/shared/session/secureStore`), never in
  AsyncStorage nor in environment variables.

## Sensitive-data audit

Before each release, audit the repo for accidentally committed sensitive data: private keys
(`BEGIN … PRIVATE KEY`, `.pem/.p8/.p12/.jks/.key`), API secrets, DB credentials, admin tokens,
and provider tokens (`ghp_`, `sk-`, `AKIA`, `AIza`, `xoxb-`).

Quick search (reliability pass — does not replace the CI scan):

```bash
grep -rniE \
  "BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|\bpassword=|\bpostgres(ql)?://[^:]+:[^@]+@" \
  apps/mobile/src apps/mobile/*.ts apps/mobile/eas.json \
  --exclude-dir=node_modules --exclude-dir=dist --exclude=package-lock.json
```

> Initial audit result (2026-08-20): **no real secret found** — only explicit `PLACEHOLDER_*`
> and example/test values.

## Commit protection

- `.gitignore` ignores `.env`, local `.env.*`, certs and keys.
- Never commit `.env` (only `.env.example` as a public template).
- CI runs **Gitleaks** (secret scanning) — see `.github/workflows/ci.yml`.

## Safe logging

Prevent logs from containing sensitive data (access/refresh tokens, passwords, sensitive
headers, private payloads). Every request/response log, breadcrumb and observability event
passes through the central sanitizer in `@/shared/observability`:

- `sanitize(value)` — recursively redacts sensitive keys (`token`, `password`, `secret`,
  `api_key`, `client_secret`, etc.).
- `sanitizeHeaders(headers)` — redacts sensitive headers (`authorization`, `cookie`,
  `x-api-key`, etc.).
- `sanitizeUrl(url)` — strips query string, user and password from URLs.

Helpers:

- `isSensitiveValue(value)` — detects if a string looks like a token/secret (e.g. JWT `eyJ…`,
  prefixes `sk-`/`ghp_`/`AKIA`) to block logs even when the key is unknown.
- `safeLog(value)` — serializes `value` with `sanitize` + `JSON.stringify` and logs with
  `console.info`. Use it in place of `console.log`/`console.info` for anything that may carry
  backend inputs or responses.

Rule: **`console.log`/`console.debug` directly with backend payloads is forbidden** when the data
may contain sensitive fields. Prefer `safeLog`. In production, Sentry already applies sanitizers
in `beforeSend`/`beforeBreadcrumb`; `safeLog` covers the console.

See [`limits.md`](./limits.md) for the consolidated list of forbidden patterns.
