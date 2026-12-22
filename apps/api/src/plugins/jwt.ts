import fastifyJwt from "@fastify/jwt";
import type { FastifyInstance } from "fastify";
import { getEnv } from "../config/env";

export async function initJwt(app: FastifyInstance) {
  const env = getEnv();

  await app.register(fastifyJwt, {
    secret: env.JWT_ACCESS_SECRET,
    sign: { expiresIn: env.JWT_ACCESS_TTL },
  });
}
