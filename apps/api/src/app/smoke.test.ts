import { describe, it, expect, afterAll } from "vitest";
import { buildApp } from "./build-app.js";
import type { FastifyInstance } from "fastify";

describe("smoke", () => {
  let app: FastifyInstance;

  afterAll(async () => {
    if (app) await app.close();
  });

  it("builds the app instance", async () => {
    app = await buildApp();
    expect(app).toBeDefined();
    expect(typeof app.ready).toBe("function");
  });

  it("GET /health returns ok", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ status: string }>();
    expect(body.status).toBe("ok");
  });

  it("GET / returns app name and version", async () => {
    const res = await app.inject({ method: "GET", url: "/" });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ name: string; version: string; env: string }>();
    expect(body.name).toBe("Giro API");
    expect(typeof body.version).toBe("string");
    expect(body.env).toBe("test");
  });

  it("includes application routes in the OpenAPI document", async () => {
    const res = await app.inject({ method: "GET", url: "/docs/json" });
    expect(res.statusCode).toBe(200);
    const { paths } = res.json<{ paths: Record<string, unknown> }>();
    for (const path of ["/api/v1/auth/login", "/api/v1/users/register", "/health", "/ready", "/"]) {
      expect(paths).toHaveProperty(path);
    }
  });
});
