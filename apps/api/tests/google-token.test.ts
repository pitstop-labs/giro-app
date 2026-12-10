import { describe, expect, it } from "vitest";
import { verifyGoogleIdToken } from "../src/modules/auth/google-token.js";

describe("verifyGoogleIdToken", () => {
  it("rejects a malformed or unsigned ID token", async () => {
    await expect(verifyGoogleIdToken("not.a.valid-id-token")).resolves.toBeNull();
  });
});
