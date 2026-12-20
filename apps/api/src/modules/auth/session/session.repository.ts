import type { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";

function hashRefreshToken(refreshToken: string): string {
  return createHash("sha256").update(refreshToken).digest("hex");
}

const sessionWithUser = {
  user: {
    select: {
      id: true,
      email: true,
      name: true,
      active: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} as const;

export function createSession(
  prisma: Pick<PrismaClient, "session">,
  data: {
    userId: string;
    refreshToken: string;
    refreshFamily: string;
    expiresAt: Date;
  },
) {
  const { refreshToken, ...session } = data;
  return prisma.session.create({
    data: { ...session, refreshTokenHash: hashRefreshToken(refreshToken) },
  });
}

export function findActiveSession(prisma: Pick<PrismaClient, "session">, id: string, userId: string) {
  return prisma.session.findFirst({
    where: { id, userId, revokedAt: null, expiresAt: { gt: new Date() }, user: { active: true } },
    select: { id: true },
  });
}

export function findSessionByRefreshToken(
  prisma: PrismaClient,
  refreshToken: string,
) {
  return prisma.session.findFirst({
    where: { refreshTokenHash: hashRefreshToken(refreshToken) },
    include: sessionWithUser,
  });
}

export function revokeSession(prisma: PrismaClient, id: string) {
  return prisma.session.update({
    where: { id },
    data: { revokedAt: new Date() },
  });
}

export function revokeSessionIfActive(prisma: Pick<PrismaClient, "session">, id: string) {
  return prisma.session.updateMany({
    where: { id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export function revokeFamily(prisma: Pick<PrismaClient, "session">, refreshFamily: string) {
  return prisma.session.updateMany({
    where: { refreshFamily },
    data: { revokedAt: new Date() },
  });
}
