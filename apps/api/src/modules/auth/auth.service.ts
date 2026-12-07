import * as argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { UnauthorizedError } from "../../shared/errors/app-error.js";
import { getEnv } from "../../config/env.js";
import { findUserByEmail } from "../users/users.repository.js";
import {
  createSession,
  findSessionByRefreshToken,
  revokeSession,
  revokeSessionIfActive,
  revokeFamily,
} from "./session.repository.js";
import type { LoginInput, LoginResponse } from "./auth.schema.js";

const DUMMY_PASSWORD_HASH = "$argon2id$v=19$m=65536,t=3,p=4$QIbu2OrWmFRJc62q/fobrw$IFFf6AfIU8SZ+cipNyht2R4St3QFDsamwlQpDkO3y/c";

export async function login(
  prisma: PrismaClient,
  jwt: { sign: (payload: object) => string },
  input: LoginInput,
): Promise<{ accessToken: string; refreshToken: string; user: LoginResponse["user"] }> {
  const email = input.email.toLowerCase().trim();
  const user = await findUserByEmail(prisma, email);

  const passwordValid = await argon2.verify(user?.password ?? DUMMY_PASSWORD_HASH, input.password);
  if (!user || !user.active || !passwordValid) {
    throw new UnauthorizedError("Invalid credentials", "INVALID_CREDENTIALS");
  }

  const accessToken = jwt.sign({ sub: user.id });
  const refreshToken = crypto.randomUUID();
  const refreshFamily = crypto.randomUUID();
  const env = getEnv();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  await createSession(prisma, {
    userId: user.id,
    refreshToken,
    refreshFamily,
    expiresAt,
  });

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      active: user.active,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    },
  };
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

  if (session.expiresAt < new Date()) {
    await revokeSession(prisma, session.id);
    throw new UnauthorizedError("Refresh token expired", "REFRESH_TOKEN_EXPIRED");
  }

  const newRefreshToken = crypto.randomUUID();
  const env = getEnv();
  const expiresAt = new Date(Date.now() + env.JWT_REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);

  const accessToken = jwt.sign({ sub: session.user.id });

  const rotation = await prisma.$transaction(async (tx) => {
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
