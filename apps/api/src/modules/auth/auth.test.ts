import { createHash } from "node:crypto";
import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import * as argon2 from "argon2";
import { buildApp } from "../../app/build-app.js";
import type { FastifyInstance } from "fastify";

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await app.prisma.session.deleteMany();
  await app.prisma.user.deleteMany();
});

const uniqueEmail = () =>
  `auth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;

async function registerUser(email: string, password = "StrongPassword1!", name = "Test") {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/users/register",
    payload: { email, password, name },
  });
  if (res.statusCode !== 201) {
    throw new Error(`Registration failed: ${res.statusCode} ${res.payload}`);
  }
  return res.json<{ id: string }>();
}

async function login(email: string, password: string, remoteAddress?: string, origin?: string) {
  return app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    remoteAddress,
    headers: origin ? { origin } : undefined,
    payload: { email, password },
  });
}

function extractRefreshCookie(res: Awaited<ReturnType<typeof login>>): string {
  const cookies = res.cookies as Array<{ name: string; value: string }>;
  const rc = cookies.find((c) => c.name === "refresh_token");
  if (!rc) throw new Error("No refresh_token cookie found");
  return `${rc.name}=${rc.value}`;
}

async function refreshWithCookie(refreshCookie: string) {
  return app.inject({
    method: "POST",
    url: "/api/v1/auth/refresh",
    headers: { cookie: refreshCookie },
  });
}

function refreshTokenFromCookie(res: Awaited<ReturnType<typeof login>>): string {
  return extractRefreshCookie(res).split("=")[1];
}

async function refreshWithBody(refreshToken: string, extra: Record<string, unknown> = {}) {
  return app.inject({
    method: "POST",
    url: "/api/v1/auth/refresh",
    payload: { refreshToken, ...extra },
  });
}

async function logoutWithCookie(refreshCookie: string) {
  return app.inject({
    method: "POST",
    url: "/api/v1/auth/logout",
    headers: { cookie: refreshCookie },
  });
}

describe("POST /api/v1/auth/login", () => {
  it("logs in with valid credentials and returns access token + user", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const res = await login(email, password);

    expect(res.statusCode).toBe(200);
    const body = res.json<{
      accessToken: string;
      refreshToken: string;
      user: { id: string; email: string; name: string; active: boolean };
    }>();
    expect(typeof body.accessToken).toBe("string");
    const session = await app.prisma.session.findFirst({
      where: {
        refreshTokenHash: createHash("sha256").update(body.refreshToken).digest("hex"),
      },
    });
    expect(app.jwt.decode<{ sid: string }>(body.accessToken)?.sid).toBe(session?.id);
    expect(typeof body.refreshToken).toBe("string");
    expect(body.accessToken.split(".").length).toBe(3);
    expect(body.user.email).toBe(email);
    expect(body.user.active).toBe(true);
    expect((body.user as Record<string, unknown>).password).toBeUndefined();
    expect(extractRefreshCookie(res).split("=")[1]).toBe(body.refreshToken);
  });

  it("sets refresh_token cookie with secure attributes", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const res = await login(email, password);

    const cookies = res.cookies as Array<{
      name: string;
      value: string;
      path: string;
      httpOnly: boolean;
      sameSite: string;
    }>;

    const refreshCookie = cookies.find((c) => c.name === "refresh_token");
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie!.httpOnly).toBe(true);
    expect(refreshCookie!.path).toBe("/api/v1/auth");
    expect(refreshCookie!.sameSite).toBe("Lax");
  });

  it("keeps browser refresh tokens out of JSON while setting the HttpOnly cookie", async () => {
    const email = uniqueEmail();
    await registerUser(email);

    const res = await login(email, "StrongPassword1!", undefined, "http://localhost:5173");

    expect(res.statusCode).toBe(200);
    expect(res.headers["set-cookie"]).toContain("HttpOnly");
    expect(res.json()).not.toHaveProperty("refreshToken");
  });

  it("creates a session record for successful login", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginResponse = await login(email, password);
    const refreshToken = refreshTokenFromCookie(loginResponse);

    const sessions = await app.prisma.session.findMany();
    expect(sessions.length).toBe(1);
    expect(sessions[0].revokedAt).toBeNull();
    expect(sessions[0].refreshTokenHash).toBe(
      createHash("sha256").update(refreshToken).digest("hex"),
    );
    expect(sessions[0]).not.toHaveProperty("refreshToken");
    expect(sessions[0].refreshFamily).toBeDefined();
  });

  it("returns same error for invalid email and wrong password (no user enumeration)", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const resWrongPass = await login(email, "WrongPassword99!");
    expect(resWrongPass.statusCode).toBe(401);
    expect(resWrongPass.json<{ code: string }>().code).toBe("INVALID_CREDENTIALS");

    const resWrongEmail = await login(uniqueEmail(), password);
    expect(resWrongEmail.statusCode).toBe(401);
    expect(resWrongEmail.json<{ code: string }>().code).toBe("INVALID_CREDENTIALS");
  });

  it("limits attempts per normalized account across IPs and clears after the window", async () => {
    const email = uniqueEmail();
    await registerUser(email);
    const limit = Number(process.env.AUTH_LOGIN_IDENTIFIER_MAX);
    const windowMs = Number(process.env.AUTH_LOGIN_IDENTIFIER_WINDOW_MS);

    for (let attempt = 0; attempt < limit; attempt++) {
      const res = await login(email, "WrongPassword99!", `192.0.2.${attempt + 1}`);
      expect(res.statusCode).toBe(401);
      expect(res.json<{ code: string }>().code).toBe("INVALID_CREDENTIALS");
    }

    const limited = await login(email.toUpperCase(), "WrongPassword99!", "198.51.100.10");
    expect(limited.statusCode).toBe(429);
    expect(limited.payload).not.toContain(email);

    await new Promise((resolve) => setTimeout(resolve, windowMs + 50));
    const reset = await login(email, "WrongPassword99!", "198.51.100.10");
    expect(reset.statusCode).toBe(401);
  });

  it("allows existing accounts to keep logging in with their legacy password length", async () => {
    const email = uniqueEmail();
    const password = "LegacyPass1!";
    await app.prisma.user.create({
      data: { email, name: "Legacy", passwordHash: await argon2.hash(password) },
    });

    const res = await login(email, password);

    expect(res.statusCode).toBe(200);
  });

  it("returns 401 for inactive account with generic error", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const user = await app.prisma.user.findFirst({ where: { email } });
    await app.prisma.user.update({
      where: { id: user!.id },
      data: { active: false },
    });

    const res = await login(email, password);

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("INVALID_CREDENTIALS");
  });

  it("returns 400 for missing fields", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "missing-pass@example.com" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("returns 400 for invalid email format", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email: "notanemail", password: "StrongPassword1!" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("rejects passwords that do not meet the shared policy", async () => {
    for (const password of ["Passw1!", "password1!", "Password!", "Password1"]) {
      const res = await login(uniqueEmail(), password);
      expect(res.statusCode).toBe(400);
    }
  });

  it("rejects login passwords above the request limit", async () => {
    const res = await login("large-password@example.com", "x".repeat(129));
    expect(res.statusCode).toBe(400);
  });
});

describe("GET /api/v1/auth/me", () => {
  it("rejects an access token whose session has expired", async () => {
    const email = uniqueEmail();
    await registerUser(email, "StrongPassword1!");
    const { accessToken } = (await login(email, "StrongPassword1!")).json<{ accessToken: string }>();
    const { sid } = app.jwt.decode<{ sid: string }>(accessToken)!;
    await app.prisma.session.update({ where: { id: sid }, data: { expiresAt: new Date(0) } });
    const response = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(response.statusCode).toBe(401);
  });

  it("returns the authenticated user profile", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();

    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${accessToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json<{ id: string; email: string; name: string }>();
    expect(body.email).toBe(email);
    expect(body.name).toBe("Test");
    const session = await app.prisma.session.findFirst({ where: { revokedAt: null } });
    expect(session).toBeDefined();
    await app.prisma.session.update({ where: { id: session!.id }, data: { revokedAt: new Date() } });
    const revoked = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(revoked.statusCode).toBe(401);
    expect((body as Record<string, unknown>).password).toBeUndefined();
  });

  it("returns 401 when no token is provided", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("MISSING_TOKEN");
  });

  it("returns 401 with malformed Authorization header", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: "Token something" },
    });

    expect(res.statusCode).toBe(401);
  });

  it("returns 401 with an invalid token", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: "Bearer invalid.token.here" },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("INVALID_TOKEN");
  });

  it("returns 401 with an expired token", async () => {
    const expiredToken = app.jwt.sign(
      { sub: "fake-user-id" },
      { expiresIn: "1ms" },
    );

    await new Promise((r) => setTimeout(r, 10));

    const res = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { authorization: `Bearer ${expiredToken}` },
    });

    expect(res.statusCode).toBe(401);
  });
});

describe("POST /api/v1/auth/refresh", () => {
  it("returns new access token and user with a fresh cookie", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const oldCookie = extractRefreshCookie(loginRes);

    const res = await refreshWithCookie(oldCookie);

    expect(res.statusCode).toBe(200);
    const body = res.json<{
      accessToken: string;
      refreshToken: string;
      user: { email: string };
    }>();
    expect(typeof body.accessToken).toBe("string");
    expect(typeof body.refreshToken).toBe("string");
    expect(body.accessToken.split(".").length).toBe(3);
    expect(body.user.email).toBe(email);
    expect(extractRefreshCookie(res).split("=")[1]).toBe(body.refreshToken);

    const cookies = res.cookies as Array<{ name: string; value: string; httpOnly?: boolean; sameSite?: string }>;
    const refreshCookie = cookies.find((c) => c.name === "refresh_token");
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie!.httpOnly).toBe(true);
    expect(refreshCookie!.sameSite).toBe("Lax");
  });

  it("keeps browser refresh tokens out of refresh JSON", async () => {
    const email = uniqueEmail();
    await registerUser(email);
    const loginRes = await login(email, "StrongPassword1!", undefined, "http://localhost:5173");
    const refreshCookie = extractRefreshCookie(loginRes);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: refreshCookie, origin: "http://localhost:5173" },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers["set-cookie"]).toContain("HttpOnly");
    expect(res.json()).not.toHaveProperty("refreshToken");
  });

  it("creates a new session on rotation and revokes the old one", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const oldCookie = extractRefreshCookie(loginRes);

    await refreshWithCookie(oldCookie);

    const sessions = await app.prisma.session.findMany();
    expect(sessions.length).toBe(2);

    const revoked = sessions.filter((s) => s.revokedAt !== null);
    expect(revoked.length).toBe(1);

    const active = sessions.filter((s) => s.revokedAt === null);
    expect(active.length).toBe(1);
  });

  it("returns 401 when no cookie is provided", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("MISSING_REFRESH_TOKEN");
  });

  it("returns 401 for an invalid refresh token", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: "refresh_token=not-a-real-token" },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("INVALID_REFRESH_TOKEN");
  });

  it("returns 401 for an expired session", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const refreshCookie = extractRefreshCookie(loginRes);

    const sessions = await app.prisma.session.findMany();
    await app.prisma.session.update({
      where: { id: sessions[0].id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await refreshWithCookie(refreshCookie);

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("REFRESH_TOKEN_EXPIRED");
  });

  it("detects reuse and revokes the entire token family", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const originalCookie = extractRefreshCookie(loginRes);

    const firstRefresh = await refreshWithCookie(originalCookie);
    const rotatedCookie = extractRefreshCookie(firstRefresh);

    // Reuse the old (already revoked) token
    const reuseRes = await refreshWithCookie(originalCookie);

    expect(reuseRes.statusCode).toBe(401);
    expect(reuseRes.json<{ code: string }>().code).toBe("TOKEN_REUSE_DETECTED");

    // The new rotated token should also be invalid
    const resAfterReuse = await refreshWithCookie(rotatedCookie);
    expect(resAfterReuse.statusCode).toBe(401);
  });

  it("allows multiple consecutive rotations", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    let cookie = extractRefreshCookie(await login(email, password));

    for (let i = 0; i < 3; i++) {
      const res = await refreshWithCookie(cookie);
      expect(res.statusCode).toBe(200);
      cookie = extractRefreshCookie(res);
    }
  });

  it("accepts refresh token in the body (native flow) and rotates", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const refreshToken = refreshTokenFromCookie(loginRes);

    const res = await refreshWithBody(refreshToken);

    expect(res.statusCode).toBe(200);
    const accessToken = res.json<{ accessToken: string }>().accessToken;
    expect(accessToken.split(".").length).toBe(3);
    const rotatedSession = await app.prisma.session.findFirst({
      where: { refreshTokenHash: createHash("sha256").update(res.json<{ refreshToken: string }>().refreshToken).digest("hex") },
    });
    expect(app.jwt.decode<{ sid: string }>(accessToken)?.sid).toBe(rotatedSession?.id);

    const sessions = await app.prisma.session.findMany();
    expect(sessions.length).toBe(2);
    expect(sessions.filter((s) => s.revokedAt !== null).length).toBe(1);
  });

  it("prefers the cookie over the body when both are present", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const cookie = extractRefreshCookie(loginRes);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie },
      payload: { refreshToken: "invalid-body-token" },
    });

    expect(res.statusCode).toBe(200);
  });

  it("returns 401 when both cookie and body are missing", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("MISSING_REFRESH_TOKEN");
  });

  it("returns 400 when refresh token in the body is malformed", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      payload: { refreshToken: 123 },
    });

    expect(res.statusCode).toBe(400);
  });
});

describe("POST /api/v1/auth/logout", () => {
  it("revokes the session and returns 204", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const refreshCookie = extractRefreshCookie(loginRes);

    const res = await logoutWithCookie(refreshCookie);

    expect(res.statusCode).toBe(204);

    const sessions = await app.prisma.session.findMany();
    expect(sessions.every((s) => s.revokedAt !== null)).toBe(true);
  });

  it("returns 204 even without a cookie (idempotent)", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
    });

    expect(res.statusCode).toBe(204);
  });

  it("revokes the session from the body and returns 204", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const refreshToken = refreshTokenFromCookie(loginRes);

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      payload: { refreshToken },
    });

    expect(res.statusCode).toBe(204);

    const sessions = await app.prisma.session.findMany();
    expect(sessions.every((s) => s.revokedAt !== null)).toBe(true);
  });

  it("cannot refresh after logout", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(email, password);

    const loginRes = await login(email, password);
    const refreshCookie = extractRefreshCookie(loginRes);

    await logoutWithCookie(refreshCookie);

    const res = await refreshWithCookie(refreshCookie);
    expect(res.statusCode).toBe(401);
  });
});
