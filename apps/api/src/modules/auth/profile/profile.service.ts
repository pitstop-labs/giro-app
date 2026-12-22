import type { PrismaClient } from "@prisma/client";
import { UnauthorizedError } from "../../../shared/errors/app-error.js";
import { findUserById } from "../../users/users.repository.js";
import { formatUser } from "../auth.shared.js";
import type { LoginResponse } from "../auth.schema.js";

export async function me(prisma: PrismaClient, userId: string): Promise<LoginResponse["user"]> {
  const user = await findUserById(prisma, userId);

  if (!user) {
    throw new UnauthorizedError("User not found", "USER_NOT_FOUND");
  }

  return formatUser(user);
}
