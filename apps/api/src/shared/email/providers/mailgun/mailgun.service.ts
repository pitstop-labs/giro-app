import FormData from "form-data";
import Mailgun from "mailgun.js";
import type { Env } from "../../../../config/env.js";
import { MailgunMessageData } from "mailgun.js/definitions";

type MailgunConfig = Pick<
  Env,
  "MAILGUN_API_KEY" | "MAILGUN_DOMAIN" | "MAILGUN_FROM" | "MAILGUN_REGION"
>;

export async function sendMailgunMessage(
  config: MailgunConfig,
  message: MailgunMessageData,
  logger: { warn: (message: string) => void },
): Promise<boolean> {
  if (!config.MAILGUN_API_KEY || !config.MAILGUN_DOMAIN || !config.MAILGUN_FROM) {
    logger.warn("Mailgun is not configured");
    return false;
  }

  const host =
    config.MAILGUN_REGION === "us" ? "api.mailgun.net" : `api.${config.MAILGUN_REGION}.mailgun.net`;
  try {
    const client = new Mailgun(FormData).client({
      username: "api",
      key: config.MAILGUN_API_KEY,
      url: `https://${host}`,
      timeout: 5000,
    });
    await client.messages.create(config.MAILGUN_DOMAIN, {
      from: config.MAILGUN_FROM,
      ...message,
    });
    return true;
  } catch {
    logger.warn("Mailgun request failed");
    return false;
  }
}
