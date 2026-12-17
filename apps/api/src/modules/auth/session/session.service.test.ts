import { describe, expect, it, vi } from "vitest";
import { refreshAccessToken } from "./session.service.js";
import { createSession, findSessionByRefreshToken, revokeFamily, revokeSessionIfActive } from "./session.repository.js";

vi.mock("./session.repository.js", () => ({
  createSession: vi.fn(),
  findSessionByRefreshToken: vi.fn(),
  revokeFamily: vi.fn(),
  revokeSession: vi.fn(),
  revokeSessionIfActive: vi.fn(),
}));

describe("refresh token rotation", () => {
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
    const tx = { $queryRaw: vi.fn().mockResolvedValue([{ id: "user-1" }]) };
    const transaction = vi.fn(async (callback: (client: typeof tx) => Promise<boolean>) => callback(tx));

    await expect(
      refreshAccessToken({ $transaction: transaction } as never, { sign: vi.fn() }, "old-token"),
    ).rejects.toMatchObject({ code: "TOKEN_REUSE_DETECTED" });

    expect(revokeFamily).toHaveBeenCalledWith(tx, "family-1");
  });

  it("locks the user before rotating a refresh token so Google conversion can revoke the whole rotation", async () => {
    const calls: string[] = [];
    const session = {
      id: "session-2",
      userId: "user-2",
      refreshFamily: "family-2",
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: "user-2",
        email: "person@gmail.com",
        name: "Person",
        active: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    };
    vi.mocked(findSessionByRefreshToken).mockResolvedValue(session as never);
    vi.mocked(revokeSessionIfActive).mockImplementation((async () => {
      calls.push("revoke-session");
      return { count: 1 } as never;
    }) as never);
    vi.mocked(createSession).mockImplementation((async () => {
      calls.push("create-session");
      return { id: "new-session-id" } as never;
    }) as never);
    const tx = {
      $queryRaw: vi.fn(async () => {
        calls.push("lock-user");
        return [{ id: "user-2" }];
      }),
    };
    const transaction = vi.fn(async (callback: (client: typeof tx) => Promise<unknown>) => callback(tx));

    const sign = vi.fn(() => "access-token");
    const result = await refreshAccessToken({ $transaction: transaction } as never, { sign }, "refresh-2");

    expect(sign).toHaveBeenCalledWith({ sub: "user-2", sid: "new-session-id" });
    expect(result.accessToken).toBe("access-token");
    expect(calls).toEqual(["lock-user", "revoke-session", "create-session"]);
  });
});
