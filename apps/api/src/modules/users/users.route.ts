import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { registerInputSchema, userResponseSchema, changePasswordInputSchema } from "./users.schema";
import { registerHandler, changePasswordHandler } from "./users.controller";
import { authGuard } from "../auth/auth.guard";

export async function initUsersRoutes(app: FastifyInstance) {
  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/users/register",
    schema: {
      tags: ["Users"],
      description: "Register a new user account.",
      body: registerInputSchema,
      response: {
        201: userResponseSchema,
      },
    },
    handler: registerHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "PUT",
    url: "/users/change-password",
    preHandler: [authGuard],
    schema: {
      tags: ["Users"],
      description: "Change the authenticated user's password.",
      security: [{ bearerAuth: [] }],
      body: changePasswordInputSchema,
    },
    handler: changePasswordHandler,
  });
}
