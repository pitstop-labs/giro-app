import * as argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { AppError, ConflictError, UnauthorizedError } from "../../shared/errors/app-error.js";
import { getEnv } from "../../config/env.js";
import { findUserByEmail, findUserByGoogleSub } from "../users/users.repository.js";
import {
  createSession,
  findSessionByRefreshToken,
  revokeSession,
  revokeSessionIfActive,
  revokeFamily,
} from "./session.repository.js";
import type { LoginInput, LoginResponse } from "./auth.schema.js";
import { verifyGoogleIdToken } from "./google-token.js";

const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=65536,t=3,p=4$QIbu2OrWmFRJc62q/fobrw$IFFf6AfIU8SZ+cipNyht2R4St3QFDsamwlQpDkO3y/c";

export async function login(
  prisma: PrismaClient,
  jwt: { sign: (payload: object) => string },
  input: LoginInput,
): Promise<{ accessToken: string; refreshToken: string; user: LoginResponse["user"] }> {
  const email = input.email.toLowerCase().trim();
  const user = await findUserByEmail(prisma, email);

  const passwordValid = await argon2.verify(
    user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    input.password,
  );
  if (!user || !user.active || !passwordValid) {
    throw new UnauthorizedError("Invalid credentials", "INVALID_CREDENTIALS");
  }

  const result = await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users
      WHERE id = ${user.id}::uuid AND active = true AND password_hash IS NOT NULL
      FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new UnauthorizedError("Invalid credentials", "INVALID_CREDENTIALS");
    }
    return createLoginSession(tx, jwt, user);
  });

  return result;
}

function formatUser(user: {
  id: string;
  email: string;
  name: string;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    active: user.active,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

function createLoginSession(
  prisma: Pick<PrismaClient, "session">,
  jwt: { sign: (payload: object) => string },
  user: {
    id: string;
    email: string;
    name: string;
    active: boolean;
    createdAt: Date;
    updatedAt: Date;
  },
) {
  const refreshToken = crypto.randomUUID();
  const refreshFamily = crypto.randomUUID();
  const env = getEnv();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  return createSession(prisma, { userId: user.id, refreshToken, refreshFamily, expiresAt }).then(
    () => ({
      accessToken: jwt.sign({ sub: user.id }),
      refreshToken,
      user: formatUser(user),
    }),
  );
}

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

export async function me(prisma: PrismaClient, userId: string): Promise<LoginResponse["user"]> {
  const { findUserById } = await import("../users/users.repository.js");
  const user = await findUserById(prisma, userId);

  if (!user) {
    throw new UnauthorizedError("User not found", "USER_NOT_FOUND");
  }

  return formatUser(user);
}

export async function refreshAccessToken(
  prisma: PrismaClient,
  jwt: { sign: (payload: object) => string },
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string; user: LoginResponse["user"] }> {
  const session = await findSessionByRefreshToken(prisma, refreshToken);

  if (!session) {
    throw new UnauthorizedError("Invalid refresh token", "INVALID_REFRESH_TOKEN");
  }

  if (session.revokedAt) {
    await revokeFamily(prisma, session.refreshFamily);
    throw new UnauthorizedError(
      "Token reuse detected — all sessions revoked",
      "TOKEN_REUSE_DETECTED",
    );
  }

  if (!session.user.active) {
    throw new UnauthorizedError("Invalid refresh token", "INVALID_REFRESH_TOKEN");
  }

  if (session.expiresAt < new Date()) {
    await revokeSession(prisma, session.id);
    throw new UnauthorizedError("Refresh token expired", "REFRESH_TOKEN_EXPIRED");
  }

  const newRefreshToken = crypto.randomUUID();
  const env = getEnv();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  const accessToken = jwt.sign({ sub: session.user.id });

  const rotation = await prisma.$transaction(async (tx) => {
    const lockedUser = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users WHERE id = ${session.userId}::uuid AND active = true FOR UPDATE
    `;
    if (lockedUser.length === 0) {
      throw new UnauthorizedError("Invalid refresh token", "INVALID_REFRESH_TOKEN");
    }

    const consumed = await revokeSessionIfActive(tx, session.id);
    if (consumed.count === 0) {
      await revokeFamily(tx, session.refreshFamily);
      return false;
    }

    await createSession(tx, {
      userId: session.user.id,
      refreshToken: newRefreshToken,
      refreshFamily: session.refreshFamily,
      expiresAt,
    });
    return true;
  });

  if (!rotation) {
    throw new UnauthorizedError(
      "Token reuse detected — all sessions revoked",
      "TOKEN_REUSE_DETECTED",
    );
  }

  return {
    accessToken,
    refreshToken: newRefreshToken,
    user: formatUser(session.user),
  };
}

export async function revokeTokens(
  prisma: PrismaClient,
  refreshToken: string | undefined,
): Promise<void> {
  if (!refreshToken) return;

  const session = await findSessionByRefreshToken(prisma, refreshToken);
  if (session && !session.revokedAt) {
    await revokeSession(prisma, session.id);
  }
}
