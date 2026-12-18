import { findVerificationUser, markEmailVerified } from "./verification.repository.js";
import type { FastifyInstance, FastifyBaseLogger } from "fastify";
import { createChallenge, confirmChallenge } from "../challenge/index.js";
import { sendMailgunMessage } from "../mailgun/index.js";
import {
  BadRequestError,
  TooManyRequestsError,
  UnauthorizedError,
} from "../../../shared/errors/app-error.js";
import { readFile } from "node:fs/promises";
import { getEnv } from "../../../config/env.js";

const template = await readFile(
  new URL("../../../public/email-templates/send-code.html", import.meta.url),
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

  const accepted = await sendMailgunMessage(
    getEnv(),
    {
      to: [user.email],
      subject: "Seu código de verificação chegou!",
      html: template,
      "recipient-variables": JSON.stringify({ [user.email]: { code, type_code: "verificação" } }),
    },
    logger,
  );

  return { accepted };
}

export async function confirmVerification(app: FastifyInstance, id: string, code: string) {
  const isChallengeValid = await confirmChallenge(app.redis, "verification", id, code);
  if (!isChallengeValid) throw new BadRequestError("Invalid or expired code", "INVALID_CODE");

  const result = await markEmailVerified(app.prisma, id);
  if (!result.count) throw new BadRequestError("Unable to verify email", "VERIFICATION_FAILED");
}
