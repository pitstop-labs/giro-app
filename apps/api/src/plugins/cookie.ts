import cookie from "@fastify/cookie";
import type { FastifyInstance } from "fastify";
import { getEnv } from "../config/env";

export async function initCookie(app: FastifyInstance) {
  const env = getEnv();

  void app.register(cookie, {
    secret: env.JWT_REFRESH_SECRET,
    parseOptions: {
      httpOnly: true,
      secure: env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
  });
}
