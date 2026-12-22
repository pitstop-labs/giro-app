import { afterEach, describe, expect, it, vi } from "vitest";
import { loginHandler, refreshTokenHandler } from "./auth.controller.js";
import { login } from "./login/login.service.js";
import { refreshAccessToken } from "./session/session.service.js";

const user = {
  id: "user-1",
  email: "person@example.com",
  name: "Person",
  active: true,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

vi.mock("./login/login.service.js", () => ({ login: vi.fn() }));
vi.mock("./session/session.service.js", () => ({
  refreshAccessToken: vi.fn(),
  me: vi.fn(),
  revokeTokens: vi.fn(),
}));

function createReply() {
  const reply = {
    code: vi.fn(),
    send: vi.fn(),
    setCookie: vi.fn(),
  };
  reply.code.mockReturnValue(reply);
  reply.send.mockReturnValue(reply);
  return reply;
}

afterEach(() => vi.clearAllMocks());

describe("browser/native auth responses", () => {
  it("sets the browser cookie and omits the refresh token from login JSON", async () => {
    vi.mocked(login).mockResolvedValue({ accessToken: "access", refreshToken: "refresh", user });
    const reply = createReply();

    await loginHandler({
      headers: { origin: "https://app.example.com" },
      body: { email: user.email, password: "secret" },
      server: { prisma: {}, jwt: {} },
    } as never, reply as never);

    expect(reply.setCookie).toHaveBeenCalledWith("refresh_token", "refresh", expect.objectContaining({ httpOnly: true }));
    expect(reply.send).toHaveBeenCalledWith({ accessToken: "access", user });
  });

  it("returns the refresh token for a native login without Origin", async () => {
    vi.mocked(login).mockResolvedValue({ accessToken: "access", refreshToken: "refresh", user });
    const reply = createReply();

    await loginHandler({
      headers: {},
      body: { email: user.email, password: "secret" },
      server: { prisma: {}, jwt: {} },
    } as never, reply as never);

    expect(reply.send).toHaveBeenCalledWith({ accessToken: "access", refreshToken: "refresh", user });
  });

  it("omits the rotated refresh token from browser refresh JSON", async () => {
    vi.mocked(refreshAccessToken).mockResolvedValue({ accessToken: "access-2", refreshToken: "refresh-2", user });
    const reply = createReply();

    await refreshTokenHandler({
      headers: { origin: "https://app.example.com" },
      cookies: { refresh_token: "refresh-1" },
      server: { prisma: {}, jwt: {} },
    } as never, reply as never);

    expect(reply.send).toHaveBeenCalledWith({ accessToken: "access-2", user });
  });
});
