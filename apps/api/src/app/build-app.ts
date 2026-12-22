import Fastify from "fastify";
import { getEnv, createLoggerConfig } from "../config/index.js";
import {
  initPrisma,
  initRedis,
  initCors,
  initCookie,
  initHelmet,
  initRateLimit,
  initErrorHandler,
  initJwt,
  initSwagger,
} from "../plugins/index.js";
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "@fastify/type-provider-zod";
import { initUsersRoutes } from "../modules/users/index.js";
import { initAuthRoutes } from "../modules/auth/index.js";
import { getPackageVersion } from "../shared/utils/index.js";

export async function buildApp() {
  const env = getEnv();

  const app = Fastify({
    logger: createLoggerConfig(),
    genReqId: () => crypto.randomUUID(),
  });

  void app.withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await initErrorHandler(app);
  await initHelmet(app);
  await initCors(app);
  await initCookie(app);
  await initJwt(app);
  await initPrisma(app);
  await initRedis(app);
  await initRateLimit(app);
  await initSwagger(app);

  await app.register(
    async (v1) => {
      await initUsersRoutes(v1);
      await initAuthRoutes(v1);
    },
    { prefix: "/api/v1" },
  );

  app.get("/health", async (_request, reply) => {
    reply.send({ status: "ok", timestamp: new Date().toISOString() });
  });

  app.get("/ready", async (_request, reply) => {
    const dbOk = app.dbStatus.connected;
    const redisOk = app.cacheStatus.connected;
    const allOk = dbOk && redisOk;

    const body = {
      status: allOk ? "ok" : "degraded",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      checks: {
        database: dbOk,
        redis: redisOk,
      },
    };

    reply.code(allOk ? 200 : 503).send(body);
  });

  app.get("/", async (_request, reply) => {
    const version = await getPackageVersion();
    reply.send({ name: "Giro API", version, env: env.NODE_ENV });
  });

  return app;
}

export type AppInstance = Awaited<ReturnType<typeof buildApp>>;
