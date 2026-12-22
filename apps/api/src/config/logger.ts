import type { FastifyServerOptions } from "fastify";
import { getEnv } from "./env";

const REDACT_PATHS = [
  "authorization",
  "cookie",
  "set-cookie",
  "access_token",
  "refresh_token",
  "password",
  "token",
  "secret",
];

export function createLoggerConfig(): FastifyServerOptions["logger"] {
  const env = getEnv();

  return {
    level: env.LOG_LEVEL,
    redact: {
      paths: REDACT_PATHS,
      censor: "[REDACTED]",
    },
    transport:
      env.NODE_ENV === "development"
        ? {
            target: "pino-pretty",
            options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname" },
          }
        : undefined,
  };
}
