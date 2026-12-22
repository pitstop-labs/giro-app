import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { buildApp } from "../../app/build-app.js";
import type { FastifyInstance } from "fastify";

function uniqueEmail() {
  return `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function registerUser(app: FastifyInstance, email: string, password = "StrongPassword1!", name = "Test") {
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

async function login(app: FastifyInstance, email: string, password: string) {
  const res = await app.inject({
    method: "POST",
    url: "/api/v1/auth/login",
    payload: { email, password },
  });
  return res;
}

describe("POST /api/v1/users/register", () => {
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

  it("registers a new user and returns 201 without password", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: {
        email: uniqueEmail(),
        password: "StrongPassword1!",
        name: "Test User",
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json<{
      id: string;
      email: string;
      name: string;
      active: boolean;
      createdAt: string;
      updatedAt: string;
    }>();

    expect(body.id).toBeDefined();
    expect(body.email).toMatch(/^test-.+@example\.com$/);
    expect(body.name).toBe("Test User");
    expect(body.active).toBe(true);
    expect(typeof body.createdAt).toBe("string");
    expect(typeof body.updatedAt).toBe("string");

    const raw = JSON.parse(res.payload) as Record<string, unknown>;
    expect(raw.password).toBeUndefined();
  });

  it("normalizes email to lowercase before persisting", async () => {
    const uppercaseLocal = `Test-Upper-${Date.now()}`;
    const inputEmail = `${uppercaseLocal}@Example.Com`;
    const expectedEmail = `${uppercaseLocal.toLowerCase()}@example.com`;

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: {
        email: inputEmail,
        password: "StrongPassword1!",
        name: "Test",
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json<{ email: string }>();
    expect(body.email).toBe(expectedEmail);
  });

  it("returns 409 when email is already in use", async () => {
    const dupEmail = uniqueEmail();

    await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: dupEmail, password: "StrongPassword1!", name: "First" },
    });

    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: dupEmail, password: "StrongPassword1!", name: "Second" },
    });

    expect(res.statusCode).toBe(409);
    const body = res.json<{ code: string; message: string }>();
    expect(body.code).toBe("EMAIL_IN_USE");
  });

  it("returns 400 for invalid email format", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: "notanemail", password: "StrongPassword1!", name: "Test" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("returns 400 when password is too short", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail(), password: "short", name: "Test" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("accepts passwords of 8 and 64 characters that meet composition rules", async () => {
    const tooShort = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail(), password: "Passw1!", name: "Test" },
    });
    expect(tooShort.statusCode).toBe(400);

    const minimum = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail(), password: "Passwo1!", name: "Test" },
    });
    expect(minimum.statusCode).toBe(201);

    const longEnough = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail(), password: `A1!${"x".repeat(61)}`, name: "Test" },
    });
    expect(longEnough.statusCode).toBe(201);
  });

  it("returns 400 when password exceeds 128 chars", async () => {
    const longPass = "A".repeat(129);
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail(), password: longPass, name: "Test" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("returns 400 when name is empty", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail(), password: "StrongPassword1!", name: "" },
    });
    expect(res.statusCode).toBe(400);
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/users/register",
      payload: { email: uniqueEmail() },
    });
    expect(res.statusCode).toBe(400);
  });
});

describe("PUT /api/v1/users/change-password", () => {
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

  it("changes password successfully and returns 204", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(app, email, password);

    const loginRes = await login(app, email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();
    const setCookie = loginRes.headers["set-cookie"];
    const refreshCookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)?.split(";")[0];

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: password, newPassword: "Passwo1!" },
    });

    expect(res.statusCode).toBe(204);

    const oldRefresh = await app.inject({
      method: "POST",
      url: "/api/v1/auth/refresh",
      headers: { cookie: refreshCookie },
    });
    expect(oldRefresh.statusCode).toBe(401);

    // Verify new password works
    const newLogin = await login(app, email, "Passwo1!");
    expect(newLogin.statusCode).toBe(200);

    // Verify old password no longer works
    const oldLogin = await login(app, email, password);
    expect(oldLogin.statusCode).toBe(401);
  });

  it("returns 401 without authentication", async () => {
    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      payload: { currentPassword: "OldPass1!", newPassword: "NewSecurePassword2!" },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("MISSING_TOKEN");
  });

  it("returns 401 when current password is wrong", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(app, email, password);

    const loginRes = await login(app, email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: "WrongPass99!", newPassword: "NewSecurePassword2!" },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json<{ code: string }>().code).toBe("INVALID_CURRENT_PASSWORD");
  });

  it("returns 400 when new password is same as current", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(app, email, password);

    const loginRes = await login(app, email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: password, newPassword: password },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json<{ code: string }>().code).toBe("SAME_PASSWORD");
  });

  it("returns 400 when new password is too short", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(app, email, password);

    const loginRes = await login(app, email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: password, newPassword: "x".repeat(14) },
    });

    expect(res.statusCode).toBe(400);
  });

  it("accepts a 64-character new password that meets composition rules", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(app, email, password);
    const loginRes = await login(app, email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: password, newPassword: `X1!${"x".repeat(61)}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it("returns 400 when missing required fields", async () => {
    const email = uniqueEmail();
    const password = "StrongPassword1!";
    await registerUser(app, email, password);

    const loginRes = await login(app, email, password);
    const { accessToken } = loginRes.json<{ accessToken: string }>();

    const res = await app.inject({
      method: "PUT",
      url: "/api/v1/users/change-password",
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { currentPassword: password },
    });

    expect(res.statusCode).toBe(400);
  });
});
