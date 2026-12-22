import cors from "@fastify/cors";
import type { FastifyInstance } from "fastify";
import { getEnv } from "../config/env";

export async function initCors(app: FastifyInstance) {
  const env = getEnv();

  const allowedOrigins = [env.CORS_ORIGIN];

  if (env.NODE_ENV === "development") {
    allowedOrigins.push("http://localhost:5173", "http://localhost:3000");
  }

  void app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        return cb(null, true);
      }
      if (env.NODE_ENV === "development") {
        return cb(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return cb(null, origin);
      }
      return cb(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 86400,
  });
}
