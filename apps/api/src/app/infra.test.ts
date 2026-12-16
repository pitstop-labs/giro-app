import { describe, it, expect } from "vitest";

describe("infra readiness", () => {
  it("GET /ready returns expected shape", async () => {
    const { buildApp } = await import("./build-app.js");
    const app = await buildApp();
    const res = await app.inject({ method: "GET", url: "/ready" });
    expect(res.statusCode).toBeOneOf([200, 503]);

    const body = res.json<{ status: string; checks: Record<string, boolean> }>();
    expect(body.status).toBeOneOf(["ok", "degraded"]);
    expect(body.checks).toBeDefined();
    expect(typeof body.checks.database).toBe("boolean");
    expect(typeof body.checks.redis).toBe("boolean");

    await app.close();
  });
});
