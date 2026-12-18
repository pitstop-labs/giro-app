import { FastifyBaseLogger } from "fastify";
import { getEnv } from "../../config";
import { SendEmailType } from "./email.types";
import { sendMailgunMessage } from "./providers/mailgun";

export async function sendMail(
  { to, subject, html, htmlVariables, text }: SendEmailType,
  logger: FastifyBaseLogger,
): Promise<{ accepted: boolean }> {
  const accepted = await sendMailgunMessage(
    getEnv(),
    {
      to,
      subject,
      html,
      "recipient-variables": JSON.stringify(htmlVariables || {}),
      text,
    },
    logger,
  );

  return { accepted };
}
