import { OAuth2Client } from "google-auth-library";
import { getEnv } from "../../../config/env.js";
import { AppError } from "../../../shared/errors/app-error.js";

const client = new OAuth2Client();

export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: true;
  name?: string;
  hostedDomain?: string;
};

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity | null> {
  const audience = getEnv().GOOGLE_OAUTH_CLIENT_IDS;
  if (audience.length === 0) {
    throw new AppError("Google login is not configured", 503, "GOOGLE_LOGIN_UNAVAILABLE");
  }

  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified !== true) return null;

    return {
      sub: payload.sub,
      email: payload.email.toLowerCase().trim(),
      emailVerified: true,
      name: payload.name,
      hostedDomain: payload.hd,
    };
  } catch {
    return null;
  }
}
