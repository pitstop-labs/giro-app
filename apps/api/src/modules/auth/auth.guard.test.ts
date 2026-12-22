import { describe, expect, it, vi } from "vitest";
import { authGuard } from "./auth.guard.js";

describe("authGuard", () => {
  it("rejects a session that belongs to a different user", async () => {
    const request = {
      headers: { authorization: "Bearer token" },
      server: {
        jwt: { verify: () => ({ sub: "user-1", sid: "session-1" }) },
        prisma: { session: { findFirst: vi.fn(async ({ where }: { where: { userId?: string } }) =>
          where.userId === "user-2" || !where.userId ? { id: "session-1" } : null) } },
      },
    };
    await expect(authGuard(request as never, {} as never)).rejects.toMatchObject({ statusCode: 401 });
  });
  it("propagates database failures instead of treating them as invalid tokens", async () => {
    const failure = new Error("database unavailable");
    const request = {
      headers: { authorization: "Bearer token" },
      server: {
        jwt: { verify: vi.fn().mockReturnValue({ sub: "user-1", sid: "session-1" }) },
        prisma: { session: { findFirst: vi.fn().mockRejectedValue(failure) } },
      },
    };

    await expect(authGuard(request as never, {} as never)).rejects.toBe(failure);
  });
});
