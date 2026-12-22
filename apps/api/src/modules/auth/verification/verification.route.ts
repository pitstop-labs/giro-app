import type { FastifyInstance, FastifyRequest } from "fastify";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import { z } from "zod";
import { authGuard } from "../auth.guard.js";
import {
  createVerificationHandler,
  confirmVerificationHandler,
} from "./verification.controller.js";
import { TooManyRequestsError } from "../../../shared/errors/app-error.js";

const userId = (request: FastifyRequest) => (request as unknown as { userId: string }).userId;

export async function initVerificationRoutes(app: FastifyInstance) {
  const byAccount = app.createRateLimit({
    max: 5,
    timeWindow: "15 minutes",
    keyGenerator: (request) => `verification:${request.routeOptions.url}:${userId(request)}`,
  });
  const byIp = app.createRateLimit({
    max: 20,
    timeWindow: "15 minutes",
    keyGenerator: (request) => `verification-ip:${request.routeOptions.url}:${request.ip}`,
  });
  const limit = async (request: FastifyRequest) => {
    try {
      for (const check of [byAccount, byIp]) {
        const result = await check(request);
        if ("isExceeded" in result && result.isExceeded) throw new TooManyRequestsError();
      }
    } catch (error) {
      if (error instanceof TooManyRequestsError) throw error;
      throw Object.assign(new Error("Verification temporarily unavailable"), { statusCode: 503 });
    }
  };

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/verifications",
    preHandler: [authGuard, limit],
    schema: {
      body: z.strictObject({}).nullish(),
      response: { 200: z.object({ accepted: z.boolean() }) },
    },
    handler: createVerificationHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/verifications/confirm",
    preHandler: [authGuard, limit],
    schema: {
      body: z.strictObject({ code: z.string().regex(/^\d{4}$/) }),
      response: { 204: z.null() },
    },
    handler: confirmVerificationHandler,
  });
}
