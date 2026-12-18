import type { FastifyReply, FastifyRequest } from "fastify";
import { createVerification, confirmVerification } from "./verification.service.js";

const userId = (request: FastifyRequest) => (request as unknown as { userId: string }).userId;

export function createVerificationHandler(request: FastifyRequest) {
  return createVerification(request.server, userId(request), request.log);
}

export async function confirmVerificationHandler(request: FastifyRequest, reply: FastifyReply) {
  await confirmVerification(
    request.server,
    userId(request),
    (request.body as { code: string }).code,
  );
  return reply.code(204).send(null);
}
