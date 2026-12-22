import type { FastifyReply, FastifyRequest } from "fastify";
import { requestPasswordReset, confirmPasswordReset } from "./password-reset.service.js";

export async function requestPasswordResetHandler(request: FastifyRequest) {
  await requestPasswordReset(request.server, (request.body as { email: string }).email, request.log);
  return { success: true as const };
}

export async function confirmPasswordResetHandler(request: FastifyRequest, reply: FastifyReply) {
  const { email, code, newPassword } = request.body as { email: string; code: string; newPassword: string };
  await confirmPasswordReset(request.server, email, code, newPassword);
  return reply.code(204).send(null);
}
