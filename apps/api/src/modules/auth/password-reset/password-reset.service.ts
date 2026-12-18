import { findUserByEmail } from "../../users/users.repository.js";
import { updateResetPassword } from "./password-reset.repository.js";
import * as argon2 from "argon2";
import type { FastifyInstance, FastifyBaseLogger } from "fastify";
import {
  createChallenge,
  confirmChallenge,
  invalidateChallenge,
  isResetEligible,
} from "../challenge/index.js";
import { sendMailgunMessage } from "../mailgun/index.js";
import { getEnv } from "../../../config/env.js";
import { BadRequestError } from "../../../shared/errors/app-error.js";
import { readFile } from "node:fs/promises";

const template = await readFile(
  new URL("../../../public/email-templates/send-code.html", import.meta.url),
  "utf8",
);

export async function requestPasswordReset(
  app: FastifyInstance,
  email: string,
  logger: FastifyBaseLogger,
) {
  const user = await findUserByEmail(app.prisma, email);
  if (!user || !user.passwordHash || !isResetEligible(user)) return;
  try {
    const code = await createChallenge(app.redis, "password-reset", user.id, user.passwordHash);
    if (code)
      await sendMailgunMessage(
        getEnv(),
        {
          to: [user.email],
          subject: "Recuperação de senha",
          html: template,
          "recipient-variables": JSON.stringify({
            [user.email]: { code, type_code: "recuperação" },
          }),
        },
        logger,
      );
  } catch {
    logger.warn("Password recovery delivery unavailable");
  }
}

export async function confirmPasswordReset(
  app: FastifyInstance,
  email: string,
  code: string,
  password: string,
) {
  const invalid = () => new BadRequestError("Invalid or expired code", "INVALID_CODE");
  const user = await findUserByEmail(app.prisma, email);
  if (!user || !user.passwordHash || !isResetEligible(user)) throw invalid();

  if (!(await confirmChallenge(app.redis, "password-reset", user.id, code, user.passwordHash)))
    throw invalid();

  const passwordHash = await argon2.hash(password);
  if (!(await updateResetPassword(app.prisma, user.id, user.passwordHash, passwordHash)))
    throw invalid();

  await invalidateChallenge(app.redis, "password-reset", user.id);
}
