import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  createSession,
  findSessionByRefreshToken,
  revokeSessionIfActive,
} from "../src/modules/auth/session.repository.js";

const token = "refresh-token-value";
const tokenHash = createHash("sha256").update(token).digest("hex");

describe("refresh token persistence", () => {
  it("stores only the SHA-256 hash of a refresh token", async () => {
    const create = vi.fn();
    const prisma = { session: { create } };

    await createSession(prisma as never, {
      userId: "user-1",
      refreshToken: token,
      refreshFamily: "family-1",
      expiresAt: new Date(),
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ refreshTokenHash: tokenHash }),
    });
    expect(create).not.toHaveBeenCalledWith({ data: expect.objectContaining({ refreshToken: token }) });
  });

  it("looks up a refresh token by its hash", async () => {
    const findFirst = vi.fn();
    const prisma = { session: { findFirst } };

    await findSessionByRefreshToken(prisma as never, token);

    expect(findFirst).toHaveBeenCalledWith({
      where: { refreshTokenHash: tokenHash },
      include: expect.any(Object),
    });
  });

  it("claims a refresh session only if it has not already been consumed", async () => {
    const updateMany = vi.fn();
    const prisma = { session: { updateMany } };

    await revokeSessionIfActive(prisma as never, "session-1");

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "session-1", revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });
});
