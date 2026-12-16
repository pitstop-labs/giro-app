import { describe, expect, it } from "vitest";
import { verifyGoogleIdToken } from "./google-token";

describe("verifyGoogleIdToken", () => {
  it("rejects a malformed or unsigned ID token", async () => {
    await expect(verifyGoogleIdToken("not.a.valid-id-token")).resolves.toBeNull();
  });
});
