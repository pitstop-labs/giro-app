import type { PrismaClient } from "@prisma/client";

export function updateResetPassword(
  prisma: PrismaClient,
  id: string,
  oldHash: string,
  passwordHash: string,
) {
  return prisma.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id, active: true, emailVerifiedAt: { not: null }, passwordHash: oldHash },
      data: { passwordHash },
    });

    if (!updated.count) return false;
    await tx.session.updateMany({
      where: { userId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return true;
  });
}
