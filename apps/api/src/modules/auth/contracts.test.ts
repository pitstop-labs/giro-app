import { describe, expect, it } from "vitest";
import {
  changePasswordInputSchema,
  loginInputSchema,
  googleLoginInputSchema,
  loginResponseSchema,
  registerInputSchema,
} from "@base/contracts";

describe("shared auth contracts", () => {
  it("allows browser auth responses to omit the cookie-only refresh token", () => {
    expect(loginResponseSchema.safeParse({
      accessToken: "access",
      user: {
        id: "user-1",
        email: "user@example.com",
        name: "User",
        active: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    }).success).toBe(true);
  });

  it("enforces the shared password policy for login", () => {
    const email = "user@example.com";
    expect(loginInputSchema.safeParse({ email, password: "Passwo1!" }).success).toBe(true);
    for (const password of ["Passw1!", "password1!", "Password!", "Password1"]) {
      expect(loginInputSchema.safeParse({ email, password }).success).toBe(false);
    }
  });

  it("limits login passwords to 128 characters", () => {
    expect(loginInputSchema.safeParse({ email: "user@example.com", password: "x".repeat(129) }).success).toBe(false);
  });

  it("accepts a bounded Google ID token", () => {
    expect(googleLoginInputSchema.safeParse({ idToken: "id-token" }).success).toBe(true);
    expect(googleLoginInputSchema.safeParse({ idToken: "" }).success).toBe(false);
    expect(googleLoginInputSchema.safeParse({ idToken: "x".repeat(8193) }).success).toBe(false);
  });

  it("validates registration and password change rules", () => {
    const base = { email: "user@example.com", name: "User" };
    expect(registerInputSchema.safeParse({ ...base, password: "Passwo1!" }).success).toBe(true);
    expect(registerInputSchema.safeParse({ ...base, password: "Passw1!" }).success).toBe(false);
    expect(registerInputSchema.safeParse({ ...base, password: `A1!${"x".repeat(125)}` }).success).toBe(true);
    expect(registerInputSchema.safeParse({ ...base, password: `A1!${"x".repeat(126)}` }).success).toBe(false);
    for (const password of ["password1!", "Password!", "Password1"]) {
      expect(registerInputSchema.safeParse({ ...base, password }).success).toBe(false);
    }
    expect(changePasswordInputSchema.safeParse({ currentPassword: "legacy", newPassword: "NewPass1!" }).success).toBe(false);
    const currentPassword = "Current1!";
    expect(changePasswordInputSchema.safeParse({ currentPassword, newPassword: "NewPass1!" }).success).toBe(true);
    expect(changePasswordInputSchema.safeParse({ currentPassword, newPassword: "x".repeat(64) }).success).toBe(false);
  });
});
