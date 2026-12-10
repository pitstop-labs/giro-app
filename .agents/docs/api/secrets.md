# Secrets da API (`apps/api`) — Contexto para IA

> Regras de segredos específicas da API. Complementam o [secrets comum](../secrets.md) e a
> ADR-0012. São **hard**; nunca introduza segredo real em código.

## O que é sensível (nunca no código)

- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` — **fora do código**; vêm do ambiente (min 32 chars).
- Credenciais de banco (`DATABASE_URL`) e Redis (`REDIS_URL`), senhas de usuário.
- `REDIS_PASSWORD` e `POSTGRES_PASSWORD` do `docker-compose.yml` (valores de dev apenas) e
  `POSTGRES_USER`/`POSTGRES_DB`.

## Como fica cada ambiente

- `.env.example` — **template público**, commitado, com placeholders/exemplos (nunca valores reais).
- `.env`, `.env.local`, `.env.production` — **nunca commitados** (`.gitignore`).
- `.env.test` — valores de teste (mockados), validar que **não** contém credenciais reais de
  produção.
- O schema Zod (`envSchema`) exige/valida as variáveis no boot; ambiente inválido → `process.exit(1)`.

## Logging seguro

- Logger pino com paths de redaction: `authorization`, `cookie`, `set-cookie`, `access_token`,
  `refresh_token`, `password`, `token`, `secret`.
- Nunca logue payloads de login/refresh ou headers de autorização crus.
- No geral, não use `console.log` com dados sensíveis do backend; confie no pino + redact.

## Auditoria e proteção de commit

- CI roda **Gitleaks** (`.github/workflows/ci.yml`).
- Antes de release, verifique `git status`/diff para evitar `.env`/`.env.test` vazando.
- `getEnv`/`loadEnv` nunca escrevem os valores de volta em fonte.

Veja [`limits.md`](./limits.md) para a lista consolidada de padrões proibidos.
