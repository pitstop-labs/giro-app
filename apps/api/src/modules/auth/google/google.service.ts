import type { PrismaClient } from "@prisma/client";
import { AppError, ConflictError, UnauthorizedError } from "../../../shared/errors/app-error.js";
import { findUserByGoogleSub } from "../../users/users.repository.js";
import { createLoginSession } from "../session/session.service.js";
import type { LoginResponse } from "../auth.schema.js";
import { verifyGoogleIdToken } from "./google-token.js";

export async function loginWithGoogle(
  prisma: PrismaClient,
  jwt: { sign: (payload: object) => string },
  idToken: string,
): Promise<{ accessToken: string; refreshToken: string; user: LoginResponse["user"] }> {
  const identity = await verifyGoogleIdToken(idToken);
  if (!identity) throw new UnauthorizedError("Invalid Google credentials", "INVALID_GOOGLE_TOKEN");

  const email = identity.email.toLowerCase().trim();
  const googleIsAuthoritative = email.endsWith("@gmail.com") || Boolean(identity.hostedDomain);

  try {
    return await prisma.$transaction(async (tx) => {
      const linked = await tx.user.findUnique({ where: { googleSub: identity.sub } });
      if (linked) {
        if (!linked.active)
          throw new UnauthorizedError("Invalid Google credentials", "INVALID_GOOGLE_TOKEN");
        return createLoginSession(tx, jwt, linked);
      }

      const existing = await tx.user.findUnique({ where: { email } });
      if (!existing) {
        const user = await tx.user.create({
          data: {
            email,
            name: identity.name?.trim() || email.split("@")[0]!,
            googleSub: identity.sub,
          },
        });
        return createLoginSession(tx, jwt, user);
      }

      if (!existing.active)
        throw new UnauthorizedError("Invalid Google credentials", "INVALID_GOOGLE_TOKEN");
      if (existing.googleSub || !existing.passwordHash || !googleIsAuthoritative) {
        throw new ConflictError(
          "Use the existing sign-in method for this account",
          "GOOGLE_ACCOUNT_LINK_REQUIRED",
        );
      }

      const converted = await tx.user.updateMany({
        where: {
          id: existing.id,
          active: true,
          googleSub: null,
          passwordHash: existing.passwordHash,
        },
        data: { googleSub: identity.sub, passwordHash: null, emailVerifiedAt: new Date() },
      });
      if (converted.count === 0) {
        throw new ConflictError(
          "Use the existing sign-in method for this account",
          "GOOGLE_ACCOUNT_LINK_REQUIRED",
        );
      }

      await tx.session.updateMany({
        where: { userId: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return createLoginSession(tx, jwt, existing);
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if ((error as { code?: string }).code !== "P2002") throw error;

    const linked = await findUserByGoogleSub(prisma, identity.sub);
    if (!linked || !linked.active) {
      throw new ConflictError(
        "Use the existing sign-in method for this account",
        "GOOGLE_ACCOUNT_LINK_REQUIRED",
      );
    }
    return createLoginSession(prisma, jwt, linked);
  }
}
