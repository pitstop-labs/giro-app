# Secrets (comum) — Contexto para IA

> Princípios globais de segredos para o monorepo (ADR-0012). Regras por app nos respectivos
> `secrets.md`: [`mobile/secrets.md`](./mobile/secrets.md) e [`api/secrets.md`](./api/secrets.md).

## Princípios globais

- **Nunca commit segredos reais.** Apenas `EXPO_PUBLIC_*`/`PLACEHOLDER_*` (mobile) e
  `.env.example` como template (api) entram no repo.
- `.env`, `.env.local`, `.env.production`, `.env.test.local` são ignorados (root `.gitignore`).
- Chaves privadas/keystores (`.pem`, `.p8`, `.p12`, `.jks`, `.key`), credenciais de DB,
  tokens admin e OAuth `client_secret` nunca entram em código cliente **nem em logs**.
- **Logging**: nunca logue payloads sensíveis. Mobile usa `safeLog`/sanitizers
  (`@/shared/observability`); API usa pino com `redact`. Em comum: sem `console.log` de secrets.
- **CI**: Gitleaks roda em todo PR/push (`.github/workflows/ci.yml`).

## Depois disso, por app

- **Mobile** — o que pode entrar no bundle, storage de sessão (SecureStore), sanitizers:
  [`secrets.md` (mobile)](./mobile/secrets.md).
- **API** — env vars, `JWT_*_SECRET`, `.env`/`.env.test`, redact de logs:
  [`secrets.md` (api)](./api/secrets.md).
- **Monorepo** — onde vivem os manifests e o lockfile: [`monorepo.md`](./monorepo.md).

## Auditoria rápida

```bash
grep -rniE \
  "BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|\bpassword=|\bpostgres(ql)?://[^:]+:[^@]+@" \
  apps packages --exclude-dir=node_modules --exclude-dir=dist \
  --exclude=package-lock.json
```

> Resultado inicial (2026-08-21): sem segredo real; apenas `PLACEHOLDER_*`/valores de exemplo/test.
