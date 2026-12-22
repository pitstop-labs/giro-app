import type { FastifyReply, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../../shared/errors/app-error.js";
import { findActiveSession } from "./session/session.repository.js";

interface JwtPayload {
  sub: string;
  iat: number;
  exp: number;
  sid: string;
}

export async function authGuard(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or invalid authorization header", "MISSING_TOKEN");
  }

  const token = authHeader.slice(7);
  let payload: JwtPayload;
  try {
    payload = request.server.jwt.verify<JwtPayload>(token);
  } catch {
    throw new UnauthorizedError("Invalid or expired token", "INVALID_TOKEN");
  }
  if (!payload.sid || !payload.sub || !(await findActiveSession(request.server.prisma, payload.sid, payload.sub))) {
    throw new UnauthorizedError("Invalid or expired token", "INVALID_TOKEN");
  }
  (request as unknown as Record<string, unknown>).userId = payload.sub;
}
