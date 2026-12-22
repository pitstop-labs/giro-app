# Secrets — Common Guidance

> Global secrets principles for the monorepo (ADR-0012). App-specific rules live in
> [`mobile/secrets.md`](./mobile/secrets.md) and [`api/secrets.md`](./api/secrets.md).

## Global principles

- **Never commit real secrets.** Only `EXPO_PUBLIC_*/PLACEHOLDER_*` (mobile) and `.env.example` as
  a template (API) belong in the repository.
- `.env`, `.env.local`, `.env.production`, and `.env.test.local` are ignored by the root
  `.gitignore`.
- Private keys/keystores (`.pem`, `.p8`, `.p12`, `.jks`, `.key`), database credentials, admin
  tokens, and OAuth `client_secret` must never be included in client code **or logs**.
- **Logging:** never log sensitive payloads. Mobile uses `safeLog`/sanitizers
  (`@/shared/observability`); the API uses pino with `redact`. Never use `console.log` for secrets.
- **CI:** Gitleaks runs on every PR/push (`.github/workflows/ci.yml`).

## App-specific guidance

- **Mobile** — what may enter the bundle, session storage (SecureStore), and sanitizers:
  [mobile secrets](./mobile/secrets.md).
- **API** — environment variables, `JWT_*_SECRET`, `.env`/`.env.test`, and log redaction:
  [API secrets](./api/secrets.md).
- **Monorepo** — manifests and lockfile locations: [monorepo.md](./monorepo.md).

## Quick audit

```bash
grep -rniE \
  "BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|\\bpassword=|\\bpostgres(ql)?://[^:]+:[^@]+@" \
  apps packages --exclude-dir=node_modules --exclude-dir=dist \
  --exclude=package-lock.json
```

> Initial result (2026-08-21): no real secrets; only `PLACEHOLDER_*`/example/test values.
