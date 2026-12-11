import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import * as argon2 from "argon2";

const { verifyGoogleIdToken } = vi.hoisted(() => ({ verifyGoogleIdToken: vi.fn() }));
vi.mock("../src/modules/auth/google-token.js", () => ({ verifyGoogleIdToken }));

import { buildApp } from "../src/app/build-app.js";

let app: FastifyInstance;
let nextIp = 1;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
});

afterAll(async () => app.close());

beforeEach(async () => {
  await app.prisma.session.deleteMany();
  await app.prisma.user.deleteMany();
  verifyGoogleIdToken.mockReset();
});

const googleLogin = (idToken = "google-id-token") =>
  app.inject({
    method: "POST",
    url: "/api/v1/auth/google",
    remoteAddress: `198.51.100.${nextIp++}`,
    payload: { idToken },
  });

describe("POST /api/v1/auth/google", () => {
  it("rejects an invalid Google ID token", async () => {
    verifyGoogleIdToken.mockResolvedValue(null);

    const response = await googleLogin("invalid");

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({ code: "INVALID_GOOGLE_TOKEN" });
  });

  it("creates a Giro session for a new verified Google user", async () => {
    verifyGoogleIdToken.mockResolvedValue({
      sub: "google-sub-1",
      email: "new.user@gmail.com",
      emailVerified: true,
      name: "New User",
      hostedDomain: undefined,
    });

    const response = await googleLogin();
    const body = response.json<{ accessToken: string; refreshToken: string; user: { id: string; email: string } }>();

    expect(response.statusCode).toBe(200);
    expect(body.user.email).toBe("new.user@gmail.com");
    expect(body.accessToken.split(".")).toHaveLength(3);
    expect(body.refreshToken).toBeTruthy();
    expect(await app.prisma.user.count({ where: { googleSub: "google-sub-1", passwordHash: null } })).toBe(1);
    expect(await app.prisma.session.count({ where: { userId: body.user.id, revokedAt: null } })).toBe(1);
  });

  it("serializes concurrent first sign-ins for the same Google sub", async () => {
    verifyGoogleIdToken.mockResolvedValue({
      sub: "google-sub-concurrent",
      email: "concurrent@gmail.com",
      emailVerified: true,
      name: "Concurrent User",
    });

    const responses = await Promise.all([googleLogin(), googleLogin()]);

    expect(responses.map((response) => response.statusCode)).toEqual([200, 200]);
    expect(await app.prisma.user.count({ where: { googleSub: "google-sub-concurrent" } })).toBe(1);
    expect(await app.prisma.session.count({ where: { user: { googleSub: "google-sub-concurrent" } } })).toBe(2);
  });

  it("converts an authoritative matching password account and revokes its old refresh token", async () => {
    const email = "convert.me@gmail.com";
    const user = await app.prisma.user.create({
      data: { email, name: "Existing", passwordHash: await argon2.hash("StrongPassword1!") },
    });
    const passwordLogin = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { email, password: "StrongPassword1!" } });
    expect(passwordLogin.statusCode).toBe(200);
    const oldRefreshToken = passwordLogin.json<{ refreshToken: string }>().refreshToken;
    verifyGoogleIdToken.mockResolvedValue({ sub: "google-sub-2", email, emailVerified: true, name: "Google Name" });

    const response = await googleLogin();

    expect(response.statusCode).toBe(200);
    expect(response.json<{ user: { id: string } }>().user.id).toBe(user.id);
    expect(await app.prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({ googleSub: "google-sub-2", passwordHash: null });
    expect(await app.prisma.session.count({ where: { userId: user.id, revokedAt: null } })).toBe(1);
    const oldRefresh = await app.inject({ method: "POST", url: "/api/v1/auth/refresh", payload: { refreshToken: oldRefreshToken } });
    expect(oldRefresh.statusCode).toBe(401);
    const oldPassword = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { email, password: "StrongPassword1!" } });
    expect(oldPassword.json()).toMatchObject({ code: "INVALID_CREDENTIALS" });
  });

  it("looks up linked users by sub and does not replace their Giro email", async () => {
    const user = await app.prisma.user.create({ data: { email: "old@example.com", name: "Old", googleSub: "google-sub-3" } });
    verifyGoogleIdToken.mockResolvedValue({ sub: "google-sub-3", email: "changed@gmail.com", emailVerified: true, name: "Changed" });

    const response = await googleLogin();

    expect(response.statusCode).toBe(200);
    expect(response.json<{ user: { id: string; email: string } }>().user).toMatchObject({ id: user.id, email: "old@example.com" });
  });

  it("refuses an untrusted email collision and a different sub already linked to that email", async () => {
    const email = "external@example.net";
    const user = await app.prisma.user.create({ data: { email, name: "Existing", passwordHash: "hash" } });
    verifyGoogleIdToken.mockResolvedValue({ sub: "google-sub-4", email, emailVerified: true, name: "Other", hostedDomain: undefined });

    const response = await googleLogin();

    expect(response.statusCode).toBe(409);
    expect(await app.prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({ googleSub: null, passwordHash: "hash" });
  });

  it("never replaces a Google sub that is already linked to an authoritative matching email", async () => {
    const user = await app.prisma.user.create({
      data: { email: "linked@gmail.com", name: "Existing", passwordHash: "hash", googleSub: "existing-sub" },
    });
    verifyGoogleIdToken.mockResolvedValue({
      sub: "other-sub",
      email: "linked@gmail.com",
      emailVerified: true,
      name: "Different Google",
    });

    const response = await googleLogin();

    expect(response.statusCode).toBe(409);
    expect(await app.prisma.user.findUnique({ where: { id: user.id } })).toMatchObject({
      googleSub: "existing-sub",
      passwordHash: "hash",
    });
  });

  it("does not authenticate an inactive linked user", async () => {
    await app.prisma.user.create({ data: { email: "inactive@gmail.com", name: "Inactive", googleSub: "google-sub-5", active: false } });
    verifyGoogleIdToken.mockResolvedValue({ sub: "google-sub-5", email: "inactive@gmail.com", emailVerified: true });

    const response = await googleLogin();

    expect(response.statusCode).toBe(401);
  });

  it("rejects missing and oversized ID tokens before verification", async () => {
    const missing = await app.inject({ method: "POST", url: "/api/v1/auth/google", remoteAddress: `198.51.100.${nextIp++}`, payload: {} });
    const oversized = await googleLogin("x".repeat(8193));

    expect(missing.statusCode).toBe(400);
    expect(oversized.statusCode).toBe(400);
    expect(verifyGoogleIdToken).not.toHaveBeenCalled();
  });
});
