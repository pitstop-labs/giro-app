import * as argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { BadRequestError, ConflictError, UnauthorizedError } from "../../shared/errors/app-error.js";
import type { RegisterInput, UserResponse, ChangePasswordInput } from "./users.schema.js";
import {
  createUser,
  findUserByEmail,
  findUserWithPassword,
  updateUserPassword,
} from "./users.repository.js";

export async function register(prisma: PrismaClient, input: RegisterInput): Promise<UserResponse> {
  const email = input.email.toLowerCase().trim();
  const existing = await findUserByEmail(prisma, email);

  if (existing) {
    throw new ConflictError("Email already in use", "EMAIL_IN_USE");
  }

  const hashedPassword = await argon2.hash(input.password);

  const user = await createUser(prisma, {
    email,
    name: input.name,
    password: hashedPassword,
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    active: user.active,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function changePassword(
  prisma: PrismaClient,
  userId: string,
  input: ChangePasswordInput,
): Promise<void> {
  const user = await findUserWithPassword(prisma, userId);
  if (!user || !user.active) {
    throw new UnauthorizedError("User not found or inactive", "USER_NOT_FOUND");
  }

  if (!user.passwordHash) {
    throw new UnauthorizedError("Current password is incorrect", "INVALID_CURRENT_PASSWORD");
  }

  const valid = await argon2.verify(user.passwordHash, input.currentPassword);
  if (!valid) {
    throw new UnauthorizedError("Current password is incorrect", "INVALID_CURRENT_PASSWORD");
  }

  if (input.currentPassword === input.newPassword) {
    throw new BadRequestError("New password must differ from current password", "SAME_PASSWORD");
  }

  const hashed = await argon2.hash(input.newPassword);
  await prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users
      WHERE id = ${user.id}::uuid AND active = true AND password_hash = ${user.passwordHash}
      FOR UPDATE
    `;
    if (locked.length === 0) {
      throw new UnauthorizedError("Current password is incorrect", "INVALID_CURRENT_PASSWORD");
    }

    await updateUserPassword(tx, user.id, hashed);
    await tx.session.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  });
}
