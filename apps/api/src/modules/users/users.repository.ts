import type { PrismaClient } from "@prisma/client";
import type { RegisterInput } from "./users.schema.js";

const userSelect = {
  id: true,
  email: true,
  name: true,
  active: true,
  createdAt: true,
  updatedAt: true,
} as const;

export function createUser(prisma: PrismaClient, data: RegisterInput & { password: string }) {
  return prisma.user.create({
    data: {
      email: data.email,
      name: data.name,
      passwordHash: data.password,
    },
    select: userSelect,
  });
}

export function findUserByEmail(prisma: PrismaClient, email: string) {
  return prisma.user.findUnique({
    where: { email },
  });
}

export function findUserByGoogleSub(prisma: Pick<PrismaClient, "user">, googleSub: string) {
  return prisma.user.findUnique({ where: { googleSub } });
}

export function findUserById(prisma: PrismaClient, id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: userSelect,
  });
}

export function findUserWithPassword(prisma: PrismaClient, id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: { id: true, passwordHash: true, active: true },
  });
}

export function updateUserPassword(prisma: Pick<PrismaClient, "user">, id: string, hashedPassword: string) {
  return prisma.user.update({
    where: { id },
    data: { passwordHash: hashedPassword },
  });
}
