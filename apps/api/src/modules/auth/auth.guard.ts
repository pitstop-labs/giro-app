import type { FastifyReply, FastifyRequest } from "fastify";
import { UnauthorizedError } from "../../shared/errors/app-error";

interface JwtPayload {
  sub: string;
  iat: number;
  exp: number;
}

export async function authGuard(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const authHeader = request.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or invalid authorization header", "MISSING_TOKEN");
  }

  const token = authHeader.slice(7);
  try {
    const payload = request.server.jwt.verify<JwtPayload>(token);
    (request as unknown as Record<string, unknown>).userId = payload.sub;
  } catch {
    throw new UnauthorizedError("Invalid or expired token", "INVALID_TOKEN");
  }
}
