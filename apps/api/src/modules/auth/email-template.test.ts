import { describe, expect, it } from "vitest";

describe("email template loading", () => {
  it("loads the password reset service", async () => {
    await expect(import("./password-reset/password-reset.service")).resolves.toHaveProperty("requestPasswordReset");
  });

  it("loads the verification service", async () => {
    await expect(import("./verification/verification.service")).resolves.toHaveProperty("createVerification");
  });
});
