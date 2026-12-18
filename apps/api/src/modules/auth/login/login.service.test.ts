import { afterEach, describe, expect, it, vi } from "vitest";
import { findUserByEmail } from "../../users";
import { login } from "./login.service.js";
import { UnauthorizedError } from "../../../shared";

const { verify } = vi.hoisted(() => ({ verify: vi.fn().mockResolvedValue(true) }));
vi.mock("argon2", () => ({ verify }));
vi.mock("../../users/users.repository.js", () => ({ findUserByEmail: vi.fn() }));

const DUMMY_HASH = "$argon2id$v=19$m=65536,t=3,p=4$QIbu2OrWmFRJc62q/fobrw$IFFf6AfIU8SZ+cipNyht2R4St3QFDsamwlQpDkO3y/c";
afterEach(() => vi.restoreAllMocks());

describe("login credential checks", () => {
  it("performs a dummy Argon2 verification for an unknown account", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue(null);
    verify.mockClear();

    await expect(
      login({} as never, { sign: vi.fn() }, { email: "missing@example.com", password: "secret" }),
    ).rejects.toMatchObject({ statusCode: 401, code: "INVALID_CREDENTIALS" });

    expect(verify).toHaveBeenCalledWith(DUMMY_HASH, "secret");
  });

  it("verifies inactive accounts but returns the same generic credentials error", async () => {
    vi.mocked(findUserByEmail).mockResolvedValue({
      id: "inactive",
      email: "inactive@example.com",
      name: "Inactive",
      active: false,
      passwordHash: DUMMY_HASH,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    verify.mockClear();

    await expect(
      login({} as never, { sign: vi.fn() }, { email: "inactive@example.com", password: "secret" }),
    ).rejects.toBeInstanceOf(UnauthorizedError);

    expect(verify).toHaveBeenCalledWith(DUMMY_HASH, "secret");
  });
});

it("rejects an old password if a reset changes the hash before session creation", async () => {
  verify.mockResolvedValue(true);
  const user = { id: "user", email: "user@example.com", name: "User", active: true, passwordHash: "old-hash", createdAt: new Date(), updatedAt: new Date() };
  vi.mocked(findUserByEmail).mockResolvedValue(user as never);
  const create = vi.fn().mockResolvedValue({ id: "session" });
  const tx = {
    $queryRaw: vi.fn(async (parts: TemplateStringsArray, ...values: unknown[]) =>
      parts.join("?").includes("password_hash = ?") && values.includes("old-hash") ? [] : [{ id: "user" }]),
    session: { create },
  };
  const prisma = { $transaction: async (fn: (client: typeof tx) => unknown) => fn(tx) };
  await expect(login(prisma as never, { sign: () => "token" }, { email: user.email, password: "old-password" }))
    .rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
  expect(tx.$queryRaw).toHaveBeenCalled();
  expect(create).not.toHaveBeenCalled();
});
