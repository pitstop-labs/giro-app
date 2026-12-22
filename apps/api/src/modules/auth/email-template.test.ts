import { describe, expect, it } from "vitest";

describe("email template loading", () => {
  it("loads the password reset service", async () => {
    await expect(import("./password-reset/password-reset.service.js")).resolves.toHaveProperty("requestPasswordReset");
  });

  it("loads the verification service", async () => {
    await expect(import("./verification/verification.service.js")).resolves.toHaveProperty("createVerification");
  });
});
