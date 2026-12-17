import { Redis } from "ioredis";
import type { FastifyInstance } from "fastify";
import { getEnv } from "../config/env";

declare module "fastify" {
  interface FastifyInstance {
    redis: Redis;
    cacheStatus: { connected: boolean };
  }
}

export async function initRedis(app: FastifyInstance) {
  const env = getEnv();

  const redis = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    enableOfflineQueue: false,
    reconnectOnError: () => false,
  });

  let connected = false;
  const status = { connected };

  app.decorate("redis", redis);
  app.decorate("cacheStatus", status);

  try {
    await redis.connect();
    connected = true;
    status.connected = true;
    app.log.info("Redis connected");
  } catch (err) {
    app.log.warn(err, "Redis connection failed — starting in degraded mode");
  }

  app.addHook("onClose", async () => {
    redis.disconnect();
    app.log.info("Redis disconnected");
  });
}
