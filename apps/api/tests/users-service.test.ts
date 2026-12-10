import { afterEach, describe, expect, it, vi } from "vitest";
import * as argon2 from "argon2";
import { changePassword } from "../src/modules/users/users.service.js";
import { findUserWithPassword, updateUserPassword } from "../src/modules/users/users.repository.js";

vi.mock("../src/modules/users/users.repository.js", () => ({
  findUserWithPassword: vi.fn(),
  updateUserPassword: vi.fn(),
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
  createUser: vi.fn(),
}));

afterEach(() => vi.clearAllMocks());

describe("changePassword", () => {
  it("updates the password and revokes active refresh sessions in one transaction", async () => {
    const currentPassword = "CurrentPassword1!";
    vi.mocked(findUserWithPassword).mockResolvedValue({
      id: "user-1",
      passwordHash: await argon2.hash(currentPassword),
      active: true,
    } as never);
    const updateMany = vi.fn().mockResolvedValue({ count: 2 });
    const queryRaw = vi.fn().mockResolvedValue([{ id: "user-1" }]);
    const tx = { $queryRaw: queryRaw, session: { updateMany } };
    const transaction = vi.fn(async (callback: (client: typeof tx) => Promise<void>) => callback(tx));

    await changePassword(
      { $transaction: transaction } as never,
      "user-1",
      { currentPassword, newPassword: "AnotherPassword2!" },
    );

    expect(transaction).toHaveBeenCalledOnce();
    expect(queryRaw).toHaveBeenCalledOnce();
    expect(updateUserPassword).toHaveBeenCalledOnce();
    expect(updateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it("does not restore a password after Google conversion wins the transaction race", async () => {
    const currentPassword = "CurrentPassword1!";
    vi.mocked(findUserWithPassword).mockResolvedValue({
      id: "user-1",
      passwordHash: await argon2.hash(currentPassword),
      active: true,
    } as never);
    const updateMany = vi.fn();
    const queryRaw = vi.fn().mockResolvedValue([]);
    const tx = { $queryRaw: queryRaw, session: { updateMany } };
    const transaction = vi.fn(async (callback: (client: typeof tx) => Promise<void>) => callback(tx));

    await expect(changePassword(
      { $transaction: transaction } as never,
      "user-1",
      { currentPassword, newPassword: "AnotherPassword2!" },
    )).rejects.toMatchObject({ code: "INVALID_CURRENT_PASSWORD" });

    expect(queryRaw).toHaveBeenCalledOnce();
    expect(updateUserPassword).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("rejects password changes for Google-only accounts", async () => {
    vi.mocked(findUserWithPassword).mockResolvedValue({
      id: "google-user",
      passwordHash: null,
      active: true,
    } as never);

    await expect(changePassword({} as never, "google-user", {
      currentPassword: "OldPassword1!",
      newPassword: "NewPassword2!",
    })).rejects.toMatchObject({ code: "INVALID_CURRENT_PASSWORD" });
    expect(updateUserPassword).not.toHaveBeenCalled();
  });
});
