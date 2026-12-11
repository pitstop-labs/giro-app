import argon2 from "argon2";
import { describe, expect, it, vi } from "vitest";
import { seedTestUser } from "../prisma/seed.js";

const localEnv = {
  NODE_ENV: "development",
  DATABASE_URL: "postgresql://base:secret@localhost:5433/base",
  TEST_USER_EMAIL: "teste@giro.local",
  TEST_USER_PASSWORD: "TestPassword123!",
};

describe("seedTestUser", () => {
  it("creates an idempotent test user with an Argon2 password hash", async () => {
    const upsert = vi.fn().mockResolvedValue({ id: "user-id" });

    const user = await seedTestUser({ user: { upsert } } as never, localEnv);

    expect(user).toEqual({ id: "user-id" });
    expect(upsert).toHaveBeenCalledOnce();
    expect(upsert.mock.calls[0][0]).toMatchObject({
      where: { email: localEnv.TEST_USER_EMAIL },
      update: {},
      create: { email: localEnv.TEST_USER_EMAIL, name: "Usuário de teste" },
    });
    expect(await argon2.verify(upsert.mock.calls[0][0].create.passwordHash, localEnv.TEST_USER_PASSWORD)).toBe(true);
  });

  it("rejects non-local databases", async () => {
    const upsert = vi.fn();

    await expect(
      seedTestUser({ user: { upsert } } as never, {
        ...localEnv,
        DATABASE_URL: "postgresql://base:secret@db.example.com:5432/base",
      }),
    ).rejects.toThrow("local development or test database");
    expect(upsert).not.toHaveBeenCalled();
  });
});
