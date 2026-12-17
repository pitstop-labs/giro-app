import type { PrismaClient } from "@prisma/client";
import { UnauthorizedError } from "../../../shared/errors/app-error.js";
import { getEnv } from "../../../config/env.js";
import { formatUser } from "../auth.shared.js";
import type { LoginResponse } from "../auth.schema.js";
import {
  createSession,
  findSessionByRefreshToken,
  revokeSession,
  revokeSessionIfActive,
  revokeFamily,
} from "./session.repository.js";

export function createLoginSession(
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
    (session) => ({
      accessToken: jwt.sign({ sub: user.id, sid: session.id }),
      refreshToken,
      user: formatUser(user),
    }),
  );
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

    const newSession = await createSession(tx, {
      userId: session.user.id,
      refreshToken: newRefreshToken,
      refreshFamily: session.refreshFamily,
      expiresAt,
    });
    return newSession.id;
  });

  if (!rotation) {
    throw new UnauthorizedError(
      "Token reuse detected — all sessions revoked",
      "TOKEN_REUSE_DETECTED",
    );
  }

  return {
    accessToken: jwt.sign({ sub: session.user.id, sid: rotation }),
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
