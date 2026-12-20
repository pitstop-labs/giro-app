import Fastify from "fastify";
import rateLimit from "@fastify/rate-limit";
import { serializerCompiler, validatorCompiler } from "@fastify/type-provider-zod";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initPasswordResetRoutes } from "./password-reset.route.js";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  confirm: vi.fn(),
  send: vi.fn(),
  hash: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("../challenge/index.js", async (importOriginal) => ({
  ...(await importOriginal()),
  createChallenge: mocks.create,
  confirmChallenge: mocks.confirm,
  invalidateChallenge: mocks.invalidate,
}));

vi.mock("../../../shared/email/email-handler.js", () => ({ sendMail: mocks.send }));

vi.mock("argon2", () => ({ hash: mocks.hash }));
const valid = {
  id: "user-1",
  email: "user@example.com",
  active: true,
  emailVerifiedAt: new Date(),
  passwordHash: "old",
};

async function setup() {
  const app = Fastify();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  const tx = {
    user: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
    session: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  const prisma = {
    user: { findUnique: vi.fn().mockResolvedValue(valid) },
    $transaction: vi.fn(async (fn) => fn(tx)),
  };
  app.decorate("prisma", prisma as never);
  app.decorate("redis", {} as never);
  await app.register(rateLimit, { global: false });
  await app.register(initPasswordResetRoutes, { prefix: "/api/v1" });
  return { app, prisma, tx };
}
const passwordRecoveryRequest = {
  method: "POST" as const,
  url: "/api/v1/auth/password-recovery",
  payload: { email: "USER@example.com" },
};
const passwordRecoveryConfirmRequest = {
  method: "POST" as const,
  url: "/api/v1/auth/password-recovery/confirm",
  payload: { email: "user@example.com", code: "123456", newPassword: "Passwo1!" },
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue("123456");
  mocks.confirm.mockResolvedValue(true);
  mocks.send.mockResolvedValue({ accepted: true });
  mocks.hash.mockResolvedValue("new-hash");
  mocks.invalidate.mockResolvedValue(undefined);
});

describe("password recovery routes", () => {
  it.each([
    null,
    { ...valid, active: false },
    { ...valid, emailVerifiedAt: null },
    { ...valid, passwordHash: null },
  ])("returns the same response for eligible and ineligible users", async (user) => {
    const { app, prisma } = await setup();
    const eligible = await app.inject(passwordRecoveryRequest);
    expect(eligible.statusCode).toBe(200);
    expect(mocks.create).toHaveBeenCalledWith(expect.anything(), "password-reset", valid.id, "old");
    expect(mocks.send).toHaveBeenCalledTimes(1);

    prisma.user.findUnique.mockResolvedValueOnce(user as never);

    const response = await app.inject(passwordRecoveryRequest);

    expect(response.statusCode).toBe(eligible.statusCode);
    expect(response.json()).toEqual(eligible.json());
    expect(mocks.send).toHaveBeenCalledTimes(1);
    await app.close();
  });

  it("consumes reset code then changes password and revokes sessions in one transaction", async () => {
    const { app, prisma, tx } = await setup();
    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(204);
    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.anything(),
      "password-reset",
      valid.id,
      "123456",
      "old",
    );
    expect(mocks.confirm.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.$transaction.mock.invocationCallOrder[0]!,
    );
    expect(tx.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: valid.id, passwordHash: "old", active: true }),
        data: { passwordHash: "new-hash" },
      }),
    );
    expect(mocks.invalidate).toHaveBeenCalledWith(expect.anything(), "password-reset", valid.id);
    expect(tx.session.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: valid.id, revokedAt: null }),
      }),
    );
    await app.close();
  });

  it("rejects invalid codes and ineligible users without changing credentials", async () => {
    const { app, prisma } = await setup();

    mocks.confirm.mockResolvedValue(false);
    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();

    prisma.user.findUnique.mockResolvedValue(null as never);
    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(400);

    await app.close();
  });
  it("rejects a credential changed after the code was consumed", async () => {
    const { app, tx } = await setup();
    tx.user.updateMany.mockResolvedValueOnce({ count: 0 });

    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(400);
    expect(tx.session.updateMany).not.toHaveBeenCalled();
    expect(mocks.invalidate).not.toHaveBeenCalled();

    await app.close();
  });

  it("propagates transaction failure after consuming the code", async () => {
    const { app, prisma } = await setup();
    prisma.$transaction.mockRejectedValueOnce(new Error("database failure"));

    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(500);
    expect(mocks.confirm).toHaveBeenCalledTimes(1);
    expect(mocks.invalidate).not.toHaveBeenCalled();

    await app.close();
  });

  it("returns success when cleanup fails after the password transaction", async () => {
    const { app, tx } = await setup();
    const warn = vi.spyOn(app.log, "warn");
    mocks.invalidate.mockRejectedValueOnce(new Error("redis unavailable"));
    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(204);
    expect(tx.user.updateMany).toHaveBeenCalled();
    expect(tx.session.updateMany).toHaveBeenCalled();
    expect(warn).toHaveBeenCalled();
    await app.close();
  });

  it("returns a generic response when delivery fails or resend is cooling down", async () => {
    const { app } = await setup();

    mocks.send.mockResolvedValue({ accepted: false });
    expect((await app.inject(passwordRecoveryRequest)).json()).toEqual({ success: true });

    mocks.create.mockResolvedValue(null);
    expect((await app.inject(passwordRecoveryRequest)).json()).toEqual({ success: true });

    mocks.create.mockRejectedValue(new Error("redis failure"));
    expect((await app.inject(passwordRecoveryRequest)).json()).toEqual({ success: true });

    await app.close();
  });

  it("limits attempts per normalized account", async () => {
    const { app } = await setup();
    mocks.confirm.mockResolvedValue(false);

    for (let i = 0; i < 5; i++)
      expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(400);
    expect((await app.inject(passwordRecoveryConfirmRequest)).statusCode).toBe(429);

    await app.close();
  });
});
