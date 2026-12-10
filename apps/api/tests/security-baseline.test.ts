import { describe, it, expect, afterAll } from "vitest";
import type { FastifyInstance } from "fastify";

describe("security baseline", () => {
  let app: FastifyInstance;

  afterAll(async () => {
    if (app) await app.close();
  });

  async function build() {
    const { buildApp } = await import("../src/app/build-app.js");
    return buildApp();
  }

  describe("CORS", () => {
    it("allows request with no Origin header", async () => {
      app = await build();
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.statusCode).toBe(200);
    });

    it("allows request from configured CORS_ORIGIN", async () => {
      app = await build();
      const res = await app.inject({
        method: "GET",
        url: "/health",
        headers: { origin: "http://localhost:5173" },
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    });

    it("blocks unknown origin (returns CORS error)", async () => {
      app = await build();
      const res = await app.inject({
        method: "GET",
        url: "/health",
        headers: { origin: "https://evil.example.com" },
      });
      expect(res.statusCode).toBe(200);
      expect(res.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("responds to preflight OPTIONS", async () => {
      app = await build();
      const res = await app.inject({
        method: "OPTIONS",
        url: "/health",
        headers: {
          origin: "http://localhost:5173",
          "access-control-request-method": "GET",
        },
      });
      expect(res.statusCode).toBe(204);
    });
  });

  describe("Helmet security headers", () => {
    it("includes security headers from helmet", async () => {
      app = await build();
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.headers["x-xss-protection"]).toBe("0");
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
    });
  });

  describe("Error handler — AppError", () => {
    it("returns correct status for AppError", async () => {
      app = await build();
      const { BadRequestError } = await import("../src/shared/errors/app-error.js");

      app.get("/test-app-error", async () => {
        throw new BadRequestError("invalid input", "INVALID_INPUT");
      });

      const res = await app.inject({ method: "GET", url: "/test-app-error" });
      expect(res.statusCode).toBe(400);
      const body = res.json<{ code: string; message: string }>();
      expect(body.code).toBe("INVALID_INPUT");
      expect(body.message).toBe("invalid input");
    });

    it("returns 409 for ConflictError", async () => {
      app = await build();
      const { ConflictError } = await import("../src/shared/errors/app-error.js");

      app.get("/test-conflict", async () => {
        throw new ConflictError("duplicate");
      });

      const res = await app.inject({ method: "GET", url: "/test-conflict" });
      expect(res.statusCode).toBe(409);
      const body = res.json<{ code: string }>();
      expect(body.code).toBe("CONFLICT");
    });

    it("returns 500 for unhandled errors", async () => {
      app = await build();
      app.get("/test-crash", async () => {
        throw new Error("boom");
      });

      const res = await app.inject({ method: "GET", url: "/test-crash" });
      expect(res.statusCode).toBe(500);
      const body = res.json<{ code: string; message: string }>();
      expect(body.code).toBe("INTERNAL_SERVER_ERROR");
      expect(body.message).toBeDefined();
    });
  });

  describe("Not found handler", () => {
    it("returns 404 with structured body for unknown routes", async () => {
      app = await build();
      const res = await app.inject({ method: "GET", url: "/nonexistent-route" });
      expect(res.statusCode).toBe(404);
      const body = res.json<{ code: string; message: string }>();
      expect(body.code).toBe("NOT_FOUND");
      expect(body.message).toBe("Route not found");
    });
  });

  describe("Rate limit", () => {
    it("rate limit headers are present", async () => {
      app = await build();
      const res = await app.inject({ method: "GET", url: "/health" });
      expect(res.headers["x-ratelimit-limit"]).toBeDefined();
      expect(res.headers["x-ratelimit-remaining"]).toBeDefined();
    });

    it("limits login requests from one IP", async () => {
      app = await build();
      for (let attempt = 0; attempt < 100; attempt++) {
        await app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          remoteAddress: "203.0.113.50",
          payload: { email: "invalid-email", password: "any-password" },
        });
      }

      const limited = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        remoteAddress: "203.0.113.50",
        payload: { email: "invalid-email", password: "any-password" },
      });

      expect(limited.statusCode).toBe(429);
      expect(limited.payload).not.toMatch(/INVALID_CREDENTIALS/);
    });

    it("limits one normalized login identifier across IPs and releases it after the window", async () => {
      app = await build();
      const email = `throttle-${Date.now()}@example.com`;
      const windowMs = Number(process.env.AUTH_LOGIN_IDENTIFIER_WINDOW_MS);

      for (let attempt = 0; attempt < Number(process.env.AUTH_LOGIN_IDENTIFIER_MAX); attempt++) {
        const res = await app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          remoteAddress: `192.0.2.${attempt + 1}`,
          payload: { email, password: "any-password" },
        });
        expect(res.statusCode).toBe(app.dbStatus.connected ? 401 : 503);
        expect(res.payload).not.toContain(email);
      }

      const limited = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        remoteAddress: "198.51.100.20",
        payload: { email: email.toUpperCase(), password: "any-password" },
      });
      expect(limited.statusCode).toBe(429);
      expect(limited.payload).not.toContain(email);

      await new Promise((resolve) => setTimeout(resolve, windowMs + 50));
      const reset = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        remoteAddress: "198.51.100.20",
        payload: { email, password: "any-password" },
      });
      expect(reset.statusCode).toBe(app.dbStatus.connected ? 401 : 503);
    });
  });
});
