import * as argon2 from "argon2";
import type { PrismaClient } from "@prisma/client";
import { UnauthorizedError } from "../../../shared/errors/app-error.js";
import { findUserByEmail } from "../../users/users.repository.js";
import { createLoginSession } from "../session/session.service.js";
import type { LoginInput, LoginResponse } from "../auth.schema.js";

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
