import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";
import type { Redis } from "ioredis";
import { getEnv } from "../config/env.js";

declare module "fastify" {
  interface FastifyRequest {
    rateLimit?: (options: { max: number; timeWindow: string }) => unknown;
  }
}

export async function initRateLimit(app: FastifyInstance) {
  const env = getEnv();

  const redis: Redis | undefined =
    env.NODE_ENV === "test" ? undefined : app.redis;

  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1m",
    redis,
    keyGenerator: (req) => req.ip,
    addHeaders: {
      "x-ratelimit-limit": true,
      "x-ratelimit-remaining": true,
      "x-ratelimit-reset": true,
    },
    errorResponseBuilder: () => Object.assign(new Error("Too many requests, please try again later"), {
      statusCode: 429,
    }),
  });
}
