# API Code Standards (`apps/api`) — AI Context

> Coding conventions for `apps/api/src`. They reflect the current code (former ADR-0014, rejected)
> and the monorepo's modular approach. ADRs prevail in any conflict.

## Module organization

- One module represents one cohesive domain in `src/modules/<domain>/` (currently `auth`, `users`).
- Each module may contain `*.route.ts`, `*.schema.ts`, `*.service.ts`, `*.controller.ts`,
  `*.repository.ts`, and `*.guard.ts` when route protection is needed.
- **Barrels:** every folder exporting files has an `index.ts` re-exporting them. Register routes in
  the composition root through barrels (`../modules/index.js`).
- Use **named exports** only; no `export default`.
- Use **one file per responsibility** (for example, service ≠ controller).

## Layers and dependency direction

`route → controller → service → repository`; routes consult schemas/guards.
`shared` never imports from modules; modules do not import another module's internals except through
its barrel.

| Responsibility | File |
|---|---|
| Register Fastify route (`.route(...)`) and guards | `*.route.ts` |
| Zod input/response schemas | `*.schema.ts` |
| HTTP handler (extract input, call service, respond/set cookie) | `*.controller.ts` |
| Business rules/orchestration | `*.service.ts` |
| Data access (Prisma) | `*.repository.ts` |
| Authentication check (`preHandler`) | `*.guard.ts` |

## Zod schemas

- Put schemas in `<domain>/schemas/*Schema.ts` and name them `nameSchema` (for example,
  `loginInputSchema`, `userResponseSchema`).
- Derive types from schemas with `z.infer<typeof schema>`; use PascalCase names (for example,
  `UserResponse`, `RegisterInput`).
- `@fastify/type-provider-zod` validates input and serializes responses automatically
  (`app.withTypeProvider<ZodTypeProvider>().route(...)`).

## Errors

- Centralized in `src/shared/errors` (`AppError` + `BadRequestError`, `UnauthorizedError`,
  `ForbiddenError`, `NotFoundError`, `ConflictError`, `TooManyRequestsError`, `isAppError`).
- **`ErrorHandler`** (`src/shared/errors/error-handler.ts`) maps errors to a consistent
  `{ code, message }` response (AppError uses `.code`/`.statusCode`, validation → 400, 429 →
  `TOO_MANY_REQUESTS`, 401 → `UNAUTHORIZED`, fallback → 500 `INTERNAL_SERVER_ERROR`, not found →
  404 `NOT_FOUND`). It is registered by the `error-handler.ts` plugin.
- Use `HTTP_CODE` from `src/shared/http` for HTTP codes. Never use ad hoc `res.status(500)`; rely
  on the global error handler.

## Style

- ESLint + typescript-eslint (recommended): `no-explicit-any` is an error; `no-unused-vars` ignores
  `^_`; `no-floating-promises` is an error. Prettier (semi, trailingComma all, printWidth 100).
- Imports: packages first, then relative; prefer barrels over deep paths.
- `type` fields use the `type` module and explicit `.js` extensions for relative TypeScript imports.

## Validation

- `npm run validate` (lint → type-check → test) must pass before completion.
- After dependency/Prisma upgrades, run `prisma:generate` (the client is not generated in a new
  workspace); keep `docker compose up` for integration tests.
