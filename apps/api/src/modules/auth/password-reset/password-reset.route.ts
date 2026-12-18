import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { z } from "zod";
import { TooManyRequestsError } from "../../../shared/errors/app-error.js";
import {
  requestPasswordResetHandler,
  confirmPasswordResetHandler,
} from "./password-reset.controller.js";
import { passwordSchema, emailSchema } from "@base/contracts";

export async function initPasswordResetRoutes(app: FastifyInstance) {
  const byAccount = app.createRateLimit({
    max: 5,
    timeWindow: "15 minutes",
    keyGenerator: (request) =>
      `reset:${request.routeOptions.url}:${createHash("sha256")
        .update((request.body as { email: string }).email)
        .digest("hex")}`,
  });

  const byIp = app.createRateLimit({
    max: 20,
    timeWindow: "15 minutes",
    keyGenerator: (request) => `reset-ip:${request.routeOptions.url}:${request.ip}`,
  });

  const limit = async (request: FastifyRequest) => {
    try {
      for (const check of [byAccount, byIp]) {
        const result = await check(request);
        if ("isExceeded" in result && result.isExceeded) throw new TooManyRequestsError();
      }
    } catch (error) {
      if (error instanceof TooManyRequestsError) throw error;
      throw Object.assign(new Error("Recovery temporarily unavailable"), { statusCode: 503 });
    }
  };

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/password-recovery",
    preHandler: [limit],
    schema: {
      body: z.strictObject({ email: emailSchema }),
      response: { 200: z.object({ success: z.literal(true) }) },
    },
    handler: requestPasswordResetHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/password-recovery/confirm",
    preHandler: [limit],
    schema: {
      body: z.strictObject({
        email: emailSchema,
        code: z.string().regex(/^\d{6}$/),
        newPassword: passwordSchema,
      }),
      response: { 204: z.null() },
    },
    handler: confirmPasswordResetHandler,
  });
}
