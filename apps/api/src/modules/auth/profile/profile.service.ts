import type { PrismaClient } from "@prisma/client";
import { UnauthorizedError } from "../../../shared/errors/app-error";
import { findUserById } from "../../users/users.repository";
import { formatUser } from "../auth.shared";
import type { LoginResponse } from "../auth.schema";

export async function me(prisma: PrismaClient, userId: string): Promise<LoginResponse["user"]> {
  const user = await findUserById(prisma, userId);

  if (!user) {
    throw new UnauthorizedError("User not found", "USER_NOT_FOUND");
  }

  return formatUser(user);
}
