import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
import type { ZodTypeProvider } from "@fastify/type-provider-zod";
import {
  loginInputSchema,
  googleLoginInputSchema,
  loginResponseSchema,
  meResponseSchema,
  refreshInputSchema,
  refreshTokenResponseSchema,
} from "./auth.schema.js";
import {
  loginHandler,
  googleLoginHandler,
  meHandler,
  refreshTokenHandler,
  logoutHandler,
} from "./auth.controller.js";
import { authGuard } from "./auth.guard.js";
import type { LoginInput } from "./auth.schema.js";
import { getEnv } from "../../config/env.js";
import { initVerificationRoutes } from "./verification/index.js";
import { initPasswordResetRoutes } from "./password-reset/index.js";

export async function initAuthRoutes(app: FastifyInstance) {
  await initVerificationRoutes(app);
  await initPasswordResetRoutes(app);
  const env = getEnv();
  const limitByIdentifier = app.createRateLimit({
    max: env.AUTH_LOGIN_IDENTIFIER_MAX,
    timeWindow: env.AUTH_LOGIN_IDENTIFIER_WINDOW_MS,
    keyGenerator: (request) => {
      const { email } = request.body as LoginInput;
      return `auth-login:${createHash("sha256").update(email.toLowerCase().trim()).digest("hex")}`;
    },
  });
  const limitGoogleByIp = app.createRateLimit({
    max: env.AUTH_LOGIN_IDENTIFIER_MAX,
    timeWindow: env.AUTH_LOGIN_IDENTIFIER_WINDOW_MS,
    keyGenerator: (request) => `auth-google:${request.ip}`,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/login",
    schema: {
      tags: ["Auth"],
      description:
        "Authenticate with email and password. Returns an access token and sets a refresh token cookie.",
      body: loginInputSchema,
      response: {
        200: loginResponseSchema,
      },
    },
    preHandler: async (request) => {
      try {
        const result = await limitByIdentifier(request);
        if ("isExceeded" in result && result.isExceeded) {
          throw Object.assign(new Error("Too many requests, please try again later"), {
            statusCode: 429,
          });
        }
      } catch (error) {
        if ((error as { statusCode?: number }).statusCode === 429) throw error;
        throw Object.assign(new Error("Authentication temporarily unavailable"), {
          statusCode: 503,
        });
      }
    },
    handler: loginHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/google",
    schema: {
      tags: ["Auth"],
      description: "Authenticate with a verified Google ID token and establish a Giro session.",
      body: googleLoginInputSchema,
      response: { 200: loginResponseSchema },
    },
    preHandler: async (request) => {
      try {
        const result = await limitGoogleByIp(request);
        if ("isExceeded" in result && result.isExceeded) {
          throw Object.assign(new Error("Too many requests, please try again later"), {
            statusCode: 429,
          });
        }
      } catch (error) {
        if ((error as { statusCode?: number }).statusCode === 429) throw error;
        throw Object.assign(new Error("Authentication temporarily unavailable"), {
          statusCode: 503,
        });
      }
    },
    handler: googleLoginHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "GET",
    url: "/auth/me",
    preHandler: [authGuard],
    schema: {
      tags: ["Auth"],
      description: "Get the authenticated user's profile.",
      security: [{ bearerAuth: [] }],
      response: {
        200: meResponseSchema,
      },
    },
    handler: meHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/refresh",
    schema: {
      tags: ["Auth"],
      description:
        "Rotate the refresh token and get a new access token. Accepts the refresh token via httpOnly cookie (web) or request body (native).",
      body: refreshInputSchema,
      response: {
        200: refreshTokenResponseSchema,
      },
    },
    handler: refreshTokenHandler,
  });

  app.withTypeProvider<ZodTypeProvider>().route({
    method: "POST",
    url: "/auth/logout",
    schema: {
      tags: ["Auth"],
      description: "Revoke the current session and clear the refresh token cookie.",
    },
    handler: logoutHandler,
  });
}
