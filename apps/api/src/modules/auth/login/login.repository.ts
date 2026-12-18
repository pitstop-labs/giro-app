import type { Prisma } from "@prisma/client";

export function lockLoginUser(tx: Prisma.TransactionClient, id: string, passwordHash: string | null) {
  return tx.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM users
    WHERE id = ${id}::uuid AND active = true AND password_hash = ${passwordHash}
    FOR UPDATE
  `;
}
