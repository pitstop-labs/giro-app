import { describe, it, expect, beforeEach } from "vitest";
import { envSchema, loadEnv, getEnv } from "./env.js";

describe("env", () => {
  beforeEach(() => {
    // Reset cached env between tests
    delete process.env.DATABASE_URL;
    delete process.env.REDIS_URL;
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.JWT_REFRESH_SECRET;
    process.env.NODE_ENV = "test";
    process.env.PORT = "3001";
    process.env.HOST = "127.0.0.1";
    process.env.CORS_ORIGIN = "http://localhost:5173";
    process.env.LOG_LEVEL = "error";
  });

  it("throws when required env vars are missing", () => {
    expect(() => loadEnv()).toThrow();
  });

  it("parses valid env with defaults", () => {
    process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
    process.env.REDIS_URL = "redis://localhost:6379";
    process.env.JWT_ACCESS_SECRET = "a".repeat(32);
    process.env.JWT_REFRESH_SECRET = "b".repeat(32);

    const env = loadEnv();
    expect(env.NODE_ENV).toBe("test");
    expect(env.PORT).toBe(3001);
    expect(env.JWT_ACCESS_TTL).toBe("15m");
    expect(env.JWT_REFRESH_TTL_DAYS).toBe(7);
    expect(env.AUTH_LOGIN_IDENTIFIER_MAX).toBe(3);
    expect(env.AUTH_LOGIN_IDENTIFIER_WINDOW_MS).toBe(2000);

    // Cached call returns same instance
    const cached = getEnv();
    expect(cached).toBe(env);
  });

  it("requires explicit secure production origin and non-placeholder secrets", () => {
    const base = {
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      REDIS_URL: "redis://localhost:6379",
      JWT_ACCESS_SECRET: "change-me-access-secret-minimum-32-chars",
      JWT_REFRESH_SECRET: "b".repeat(40),
      CORS_ORIGIN: "http://app.example.com",
    };

    expect(envSchema.safeParse(base).success).toBe(false);
    expect(envSchema.safeParse({
      ...base,
      JWT_ACCESS_SECRET: "a".repeat(40),
      CORS_ORIGIN: "https://app.example.com",
    }).success).toBe(true);
    expect(envSchema.safeParse({ ...base, NODE_ENV: undefined }).success).toBe(false);
  });

  it("parses optional Google OAuth audiences without a client secret", () => {
    const base = {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://test:test@localhost:5432/test",
      REDIS_URL: "redis://localhost:6379",
      JWT_ACCESS_SECRET: "a".repeat(40),
      JWT_REFRESH_SECRET: "b".repeat(40),
    };

    expect(envSchema.parse(base).GOOGLE_OAUTH_CLIENT_IDS).toEqual([]);
    expect(envSchema.parse({ ...base, GOOGLE_OAUTH_CLIENT_IDS: "web.apps.example, preview.apps.example" })
      .GOOGLE_OAUTH_CLIENT_IDS).toEqual(["web.apps.example", "preview.apps.example"]);
  });
});

describe("Mailgun configuration", () => {
  const base = { NODE_ENV: "test", DATABASE_URL: "postgresql://test:test@localhost:5432/test", REDIS_URL: "redis://localhost:6379", JWT_ACCESS_SECRET: "a".repeat(40), JWT_REFRESH_SECRET: "b".repeat(40) };
  it("allows unconfigured development and requires complete, valid configuration when present", () => {
    expect(envSchema.safeParse(base).success).toBe(true);
    expect(envSchema.safeParse({ ...base, MAILGUN_API_KEY: "key" }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, MAILGUN_API_KEY: "key", MAILGUN_DOMAIN: "mg.example.com", MAILGUN_FROM: "noreply@example.com", MAILGUN_REGION: "eu" }).success).toBe(true);
    expect(envSchema.safeParse({ ...base, MAILGUN_API_KEY: "key", MAILGUN_DOMAIN: "evil/path", MAILGUN_FROM: "noreply@example.com" }).success).toBe(false);
  });
});
