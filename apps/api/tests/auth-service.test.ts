import { afterEach, describe, expect, it, vi } from "vitest";
import { UnauthorizedError } from "../src/shared/errors/app-error.js";
import { login, refreshAccessToken } from "../src/modules/auth/auth.service.js";
import { findUserByEmail } from "../src/modules/users/users.repository.js";
import { findSessionByRefreshToken, revokeFamily, revokeSessionIfActive } from "../src/modules/auth/session.repository.js";

const { verify } = vi.hoisted(() => ({ verify: vi.fn().mockResolvedValue(true) }));

vi.mock("argon2", () => ({ verify }));
vi.mock("../src/modules/users/users.repository.js", () => ({
  findUserByEmail: vi.fn(),
}));
vi.mock("../src/modules/auth/session.repository.js", () => ({
  createSession: vi.fn(),
  findSessionByRefreshToken: vi.fn(),
  revokeFamily: vi.fn(),
  revokeSession: vi.fn(),
  revokeSessionIfActive: vi.fn(),
}));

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
      password: DUMMY_HASH,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as never);
    verify.mockClear();

    await expect(
      login({} as never, { sign: vi.fn() }, { email: "inactive@example.com", password: "secret" }),
    ).rejects.toBeInstanceOf(UnauthorizedError);

    expect(verify).toHaveBeenCalledWith(DUMMY_HASH, "secret");
  });

  it("revokes the token family when another request consumes the refresh token first", async () => {
    const session = {
      id: "session-1",
      userId: "user-1",
      refreshFamily: "family-1",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: "user-1",
        email: "person@example.com",
        name: "Person",
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
    vi.mocked(findSessionByRefreshToken).mockResolvedValue(session as never);
    vi.mocked(revokeSessionIfActive).mockResolvedValue({ count: 0 } as never);
    const tx = {};
    const transaction = vi.fn(async (callback: (client: typeof tx) => Promise<boolean>) => callback(tx));

    await expect(
      refreshAccessToken({ $transaction: transaction } as never, { sign: vi.fn() }, "old-token"),
    ).rejects.toMatchObject({ code: "TOKEN_REUSE_DETECTED" });

    expect(revokeFamily).toHaveBeenCalledWith(tx, "family-1");
  });
});
