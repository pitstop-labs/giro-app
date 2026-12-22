import { PrismaClient } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { getEnv } from "../config/env";

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient;
    dbStatus: { connected: boolean };
  }
}

export async function initPrisma(app: FastifyInstance) {
  const env = getEnv();
  const log: Array<Prisma.LogLevel> =
    env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

  const prisma = new PrismaClient({ log, datasourceUrl: env.DATABASE_URL });
  const status = { connected: false };

  app.decorate("prisma", prisma);
  app.decorate("dbStatus", status);

  try {
    await prisma.$connect();
    status.connected = true;
    app.log.info("Prisma connected");
  } catch (err) {
    app.log.warn(err, "Prisma connection failed — starting in degraded mode");
  }

  app.addHook("onClose", async () => {
    await prisma.$disconnect();
    app.log.info("Prisma disconnected");
  });
}
