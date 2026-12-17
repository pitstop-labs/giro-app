import { describe, expect, it, vi } from "vitest";
import { authGuard } from "./auth.guard.js";

describe("authGuard", () => {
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
