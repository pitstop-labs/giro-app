import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    fileParallelism: false,
    testTimeout: 10000,
    include: ["src/**/*.test.ts", "prisma/**/*.test.ts"],
    env: {
      NODE_ENV: "test",
      PORT: "3001",
      HOST: "127.0.0.1",
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgresql://base:base_password@localhost:5433/base_test",
      REDIS_URL: process.env.TEST_REDIS_URL ?? "redis://:redis_password@localhost:6380",
      JWT_ACCESS_SECRET: "test-access-secret-for-testing-minimum-length-32",
      JWT_REFRESH_SECRET: "test-refresh-secret-for-testing-minimum-length-32",
      CORS_ORIGIN: "http://localhost:5173",
      AUTH_LOGIN_IDENTIFIER_MAX: "3",
      AUTH_LOGIN_IDENTIFIER_WINDOW_MS: "2000",
      GOOGLE_OAUTH_CLIENT_IDS: process.env.TEST_GOOGLE_OAUTH_CLIENT_IDS ?? "test-client.apps.googleusercontent.com",
      LOG_LEVEL: "error",
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/__tests__/**"],
    },
  },
});
