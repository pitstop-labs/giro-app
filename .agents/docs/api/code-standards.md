# Code standards da API (`apps/api`) — Contexto para IA

> Convenções de escrita para `apps/api/src`. Refletem o que já está no código (ex-ADR-0014,
> rejeitada) e o espírito modular do monorepo. Em conflito com uma ADR, **a ADR vence**.

## Organização de módulos

- Um módulo = um domínio coeso, em `src/modules/<dominio>/` (hoje: `auth`, `users`).
- cada módulo possui: `*.route.ts`, `*.schema.ts`, `*.service.ts`, `*.controller.ts`,
  `*.repository.ts` (+ `*.guard.ts` quando há proteção de rota).
- **Barrels**: toda pasta que exporta arquivos tem um `index.ts` re-exportando. Rotas registradas
  no composition root via barrels (`../modules/index.js`).
- **Named exports** apenas; sem `export default`.
- **Um arquivo por responsabilidade** (ex.: service ≠ controller).

## Camadas e direção de dependência

`route → controller → service → repository`; schemas/guard são consultados pelas rotas.
`shared` não importa de módulos; módulos não importam internos de outros módulos além do barrel.

| Responsabilidade | Arquivo |
|---|---|
| Registrar rota Fastify (`.route(...)`) e guards | `*.route.ts` |
| Schemas Zod de input/response | `*.schema.ts` |
| Handler HTTP (extrai input, chama service, responde/cookie) | `*.controller.ts` |
| Regras de negócio / orquestração | `*.service.ts` |
| Acesso a dados (Prisma) | `*.repository.ts` |
| Verificação de autenticação (`preHandler`) | `*.guard.ts` |

## Schemas Zod

- Schemas em `<dominio>/schemas/*Schema.ts`, nomeados `nomeSchema` (ex.: `loginInputSchema`,
  `userResponseSchema`).
- Tipos derivados dos schemas via `z.infer<typeof schema>`; nomes PascalCase (ex.: `UserResponse`,
  `RegisterInput`).
- `@fastify/type-provider-zod` valida input e serializa response automaticamente
  (`app.withTypeProvider<ZodTypeProvider>().route(...)`).

## Erros

- Centralizados em `src/shared/errors` (`AppError` + `BadRequestError`, `UnauthorizedError`,
  `ForbiddenError`, `NotFoundError`, `ConflictError`, `TooManyRequestsError`, `isAppError`).
- **`ErrorHandler`** (`src/shared/errors/error-handler.ts`) é a classe centralizadora que mapeia
  qualquer erro → resposta **sempre `{ code, message }`** (AppError usa `.code`/`.statusCode`,
  validação → 400, 429 → `TOO_MANY_REQUESTS`, 401 → `UNAUTHORIZED`, fallback → 500
  `INTERNAL_SERVER_ERROR`, not-found → 404 `NOT_FOUND`). Ligada no plugin `error-handler.ts`.
- HTTP codes via `HTTP_CODE` (`src/shared/http`). Nunca `res.status(500)` ad hoc — use o
  error-handler global.

## Estilo

- ESLint + typescript-eslint (recommended): `no-explicit-any` é erro, `no-unused-vars` ignora
  `^_`, `no-floating-promises` é erro. Prettier (semi, trailingComma all, printWidth 100).
- Imports: pacotes primeiro, depois relativos; prefira barrels a caminhos profundos.
- `type` fields ficam com `type` module e imports explícitos de `.js` nos caminhos relativos TS.

## Validação

- `npm run validate` (lint → type-check → test) deve estar verde antes de concluir.
- Upgrade de dependências/Prisma: rode `prisma:generate` (o client não é gerado em workspace
  novo); mantenha `docker compose up` para os testes de integração.
