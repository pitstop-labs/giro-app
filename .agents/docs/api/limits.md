# Limites e Anti-Patterns da API (`apps/api`) — Contexto para IA

> Lista de padrões **proibidos** específicos da API. Em conflito com uma ADR, **a ADR vence**.

## Segredos e ambiente

- ❌ Commitar `.env`, `.env.test`, `.env.production` ou credenciais reais.
- ❌ Colocar `JWT_ACCESS_SECRET`/`JWT_REFRESH_SECRET` no código; vêm só do ambiente.
- ❌ Ter valores reais em `.env.example` (deve ser template com placeholders).
- ❌ Hardcodar `DATABASE_URL`/`REDIS_URL` de produção no source ou nos testes.

## Logging

- ❌ Logar payloads de login/refresh, senhas ou headers de autorização crus.
- ❌ `console.log`/`console.debug` com dados sensíveis do backend; usar pino com redact
  (`authorization`, `cookie`, `token`, `password`, `secret`).
- ❌ Redaction incompleto que deixe vazar `refresh_token`/`access_token` em log.

## Arquitetura

- ❌ Lógica de negócio em `*.route.ts` ou `*.controller.ts` (fica em `*.service.ts`).
- ❌ `shared` importar de `modules`.
- ❌ Acesso direto ao banco fora de `*.repository.ts` (salvo onde já existir padrão).
- ❌ Sem `export default` (só named exports); barrer `index.ts` por pasta que exporta.
- ❌ Mover código para `shared` por reuso especulativo (só com ≥ 2 consumidores ou infra
  transversal).

## Autenticação / tokens

- ❌ Persistir refresh tokens em claro; PostgreSQL guarda somente SHA-256 e o transporte usa
  cookie httpOnly no web ou body no native.
- ❌ Não aplicar `authGuard` em rotas que exijam autenticação.
- ❌ Ignorar detecção de reuse (revogação da família) ao implementar refresh.

## Infra e testes

- ❌ Rodar `npm test` esperando passar sem `docker compose up` para os testes de integração
  (`auth`/`users`); smoke/unit (`test:ci`) não exigem infra.
- ❌ Não gerar o Prisma client (`prisma:generate`) após mudança no schema → type-check quebra.
- ❌ Apontar `REDIS_URL` dos testes para porta errada (usar `redis://:redis_password@localhost:6380`).

## Fluxo de trabalho

- Manter `cd apps/api && npm run validate` verde (lint → type-check → test) antes de concluir.
- Mudança de arquitetura → proponha nova ADR (ver [`decisions.md`](../decisions.md)).
