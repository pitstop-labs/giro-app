import { afterEach, describe, expect, it, vi } from "vitest";
import { sendMailgunMessage } from "./mailgun.service.js";
const sdk = vi.hoisted(() => ({ create: vi.fn(), client: vi.fn() }));
vi.mock("mailgun.js", () => ({
  default: class {
    client = sdk.client;
  },
}));
const config = {
  MAILGUN_API_KEY: "test-private-key",
  MAILGUN_DOMAIN: "mg.example.com",
  MAILGUN_FROM: "sender@example.com",
  MAILGUN_REGION: "us" as const,
};
const message = { to: "user@example.com", subject: "Verification", text: "Code: 1234" };
const logger = { warn: vi.fn() };
afterEach(() => {
  vi.clearAllMocks();
});
describe("Mailgun delivery", () => {
  it.each([
    ["us", "https://api.mailgun.net"],
    ["eu", "https://api.eu.mailgun.net"],
    ["au", "https://api.au.mailgun.net"],
  ] as const)("uses the %s endpoint and sends the message", async (region, url) => {
    sdk.client.mockReturnValue({ messages: { create: sdk.create } });
    sdk.create.mockResolvedValue({ id: "accepted" });
    expect(await sendMailgunMessage({ ...config, MAILGUN_REGION: region }, message, logger)).toBe(
      true,
    );
    expect(sdk.client).toHaveBeenCalledWith({
      username: "api",
      key: config.MAILGUN_API_KEY,
      url,
      timeout: 5000,
    });
    expect(sdk.create).toHaveBeenCalledWith(config.MAILGUN_DOMAIN, {
      from: config.MAILGUN_FROM,
      ...message,
    });
  });

  it("returns false and logs safely when the SDK fails", async () => {
    sdk.client.mockReturnValue({ messages: { create: sdk.create } });
    sdk.create.mockRejectedValue(new Error("user@example.com 1234 test-private-key"));
    expect(await sendMailgunMessage(config, message, logger)).toBe(false);
    expect(logger.warn).toHaveBeenCalled();
    expect(JSON.stringify(logger.warn.mock.calls)).not.toMatch(
      /1234|user@example.com|test-private-key/,
    );
  });

  it("does not send when configuration is absent", async () => {
    expect(await sendMailgunMessage({ MAILGUN_REGION: "us" }, message, logger)).toBe(false);
    expect(sdk.client).not.toHaveBeenCalled();
  });
});
