import type { FastifyRequest, FastifyReply } from "fastify";
import { HTTP_CODE } from "../../shared/http/codes";
import { register, changePassword } from "./users.service";

export async function registerHandler(request: FastifyRequest, reply: FastifyReply) {
  const user = await register(request.server.prisma, request.body as never);
  reply.code(HTTP_CODE.CREATED).send(user);
}

export async function changePasswordHandler(request: FastifyRequest, reply: FastifyReply) {
  const userId = (request as unknown as Record<string, unknown>).userId as string;
  await changePassword(request.server.prisma, userId, request.body as { currentPassword: string; newPassword: string });
  reply.code(HTTP_CODE.NO_CONTENT).send();
}
