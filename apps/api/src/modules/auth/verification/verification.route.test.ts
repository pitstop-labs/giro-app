import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initVerificationRoutes } from "./verification.route.js";

const mocks = vi.hoisted(() => ({ create: vi.fn(), confirm: vi.fn(), send: vi.fn() }));
vi.mock("../challenge/index.js", () => ({
  createChallenge: mocks.create,
  confirmChallenge: mocks.confirm,
}));
vi.mock("../../../shared/email/email-handler.js", () => ({ sendMail: mocks.send }));

async function appForTest() {
  const app = Fastify();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  const user = { id: "user-1", email: "actual@example.com", active: true, emailVerifiedAt: null };
  const prisma = {
    session: { findFirst: vi.fn().mockResolvedValue({ id: "session" }) },
    user: {
      findUnique: vi.fn().mockResolvedValue(user),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  };
  app.decorate("prisma", prisma as never);
  app.decorate("redis", {} as never);
  app.decorate("jwt", { verify: () => ({ sub: user.id, sid: "session" }) } as never);
  await app.register(rateLimit, { global: false });
  await app.register(initVerificationRoutes, { prefix: "/api/v1" });
  return { app, prisma };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue("1234");
  mocks.confirm.mockResolvedValue(true);
  mocks.send.mockResolvedValue({ accepted: true });
});
describe("verification routes", () => {
  it("requires authentication and rejects caller-selected destinations", async () => {
    const { app } = await appForTest();
    expect(
      (await app.inject({ method: "POST", url: "/api/v1/auth/verifications" })).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/auth/verifications",
          headers: { authorization: "Bearer token" },
          payload: { email: "other@example.com" },
        })
      ).statusCode,
    ).toBe(400);
    await app.close();
  });

  it("sends to the authenticated user and enforces resend cooldown", async () => {
    const { app } = await appForTest();
    const request = {
      method: "POST" as const,
      url: "/api/v1/auth/verifications",
      headers: { authorization: "Bearer token" },
    };
    expect((await app.inject(request)).statusCode).toBe(200);
    expect(mocks.create).toHaveBeenCalledWith(expect.anything(), "verification", "user-1");
    expect(mocks.send).toHaveBeenCalledWith(
      expect.objectContaining({ to: ["actual@example.com"], htmlVariables: { "actual@example.com": { code: "1234", type_code: "verificação" } } }),
      expect.anything(),
    );
    mocks.create.mockResolvedValue(null);
    expect((await app.inject(request)).statusCode).toBe(429);
    await app.close();
  });

  it("reports provider failure without exposing the code", async () => {
    const { app } = await appForTest();
    mocks.send.mockResolvedValue({ accepted: false });
    const response = await app.inject({
      method: "POST",
      url: "/api/v1/auth/verifications",
      headers: { authorization: "Bearer token" },
    });
    expect(response.json()).toEqual({ accepted: false });
    await app.close();
  });

  it("limits repeated attempts per account", async () => {
    const { app } = await appForTest();
    mocks.confirm.mockResolvedValue(false);
    const request = {
      method: "POST" as const,
      url: "/api/v1/auth/verifications/confirm",
      headers: { authorization: "Bearer token" },
      payload: { code: "1234" },
    };
    for (let i = 0; i < 5; i++) expect((await app.inject(request)).statusCode).toBe(400);
    expect((await app.inject(request)).statusCode).toBe(429);
    await app.close();
  });

  it("confirms only the authenticated user's verification challenge", async () => {
    const { app, prisma } = await appForTest();
    const request = {
      method: "POST" as const,
      url: "/api/v1/auth/verifications/confirm",
      headers: { authorization: "Bearer token" },
      payload: { code: "1234" },
    };
    expect((await app.inject(request)).statusCode).toBe(204);
    expect(mocks.confirm).toHaveBeenCalledWith(expect.anything(), "verification", "user-1", "1234");
    expect(prisma.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: "user-1" }) }),
    );
    mocks.confirm.mockResolvedValue(false);
    expect((await app.inject(request)).statusCode).toBe(400);
    await app.close();
  });
});
