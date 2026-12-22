import { findVerificationUser, markEmailVerified } from "./verification.repository";
import type { FastifyInstance, FastifyBaseLogger } from "fastify";
import { createChallenge, confirmChallenge } from "../challenge/index";
import {
  BadRequestError,
  TooManyRequestsError,
  UnauthorizedError,
} from "../../../shared/errors/app-error";
import { readFile } from "node:fs/promises";
import { sendMail } from "../../../shared/email/email-handler";

const template = await readFile(
  new URL(import.meta.url.endsWith("/app/server.js")
    ? "../public/email-templates/send-code.html"
    : "../../../public/email-templates/send-code.html", import.meta.url),
  "utf8",
);

export async function createVerification(
  app: FastifyInstance,
  id: string,
  logger: FastifyBaseLogger,
) {
  const user = await findVerificationUser(app.prisma, id);
  if (!user?.active) throw new UnauthorizedError();
  if (user.emailVerifiedAt) return { accepted: true };

  const code = await createChallenge(app.redis, "verification", user.id);
  if (!code) throw new TooManyRequestsError("Please wait before requesting another code");

  return sendMail(
    {
      to: [user.email],
      subject: "Seu código de verificação chegou!",
      html: template,
      htmlVariables: { [user.email]: { code, type_code: "verificação" } },
    },
    logger,
  );

}

export async function confirmVerification(app: FastifyInstance, id: string, code: string) {
  const isChallengeValid = await confirmChallenge(app.redis, "verification", id, code);
  if (!isChallengeValid) throw new BadRequestError("Invalid or expired code", "INVALID_CODE");

  const result = await markEmailVerified(app.prisma, id);
  if (!result.count) throw new BadRequestError("Unable to verify email", "VERIFICATION_FAILED");
}
