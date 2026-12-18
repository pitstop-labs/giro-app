import type { PrismaClient } from "@prisma/client";

export function findVerificationUser(prisma: PrismaClient, id: string) {
  return prisma.user.findUnique({ where: { id } });
}

export function markEmailVerified(prisma: PrismaClient, id: string) {
  return prisma.user.updateMany({
    where: { id, active: true, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
}
