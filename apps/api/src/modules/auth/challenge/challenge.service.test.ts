import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Redis } from "ioredis";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createChallenge,
  confirmChallenge,
  invalidateChallenge,
  isResetEligible,
} from "./challenge.service.js";

let redis: Redis;
let server: ChildProcess;
let directory: string;
beforeAll(async () => {
  directory = mkdtempSync(join("/tmp", "gc-"));
  const socket = join(directory, "redis.sock");
  server = spawn(
    "redis-server",
    ["--port", "0", "--unixsocket", socket, "--save", "", "--appendonly", "no"],
    { stdio: "ignore" },
  );
  for (let attempt = 0; attempt < 100 && !existsSync(socket); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  redis = new Redis({ path: socket, retryStrategy: (times) => (times < 30 ? 20 : null) });
  await redis.ping();
});
beforeEach(async () => {
  await redis.flushdb();
});
afterAll(() => {
  redis?.disconnect();
  server?.kill();
  if (directory) rmSync(directory, { recursive: true, force: true });
});

describe("authentication challenges", () => {
  it("creates separate four and six digit challenges with ten minute expiry", async () => {
    const verification = await createChallenge(redis, "verification", "user");
    const reset = await createChallenge(redis, "password-reset", "user", "hash");
    expect(verification).toMatch(/^\d{4}$/);
    expect(reset).toMatch(/^\d{6}$/);
    const keys = await redis.keys("*");
    expect(keys).toHaveLength(4);
    const ttls = await Promise.all(keys.map((key) => redis.ttl(key)));
    expect(ttls.filter((ttl) => ttl > 590 && ttl <= 600)).toHaveLength(2);
    expect(await confirmChallenge(redis, "verification", "user", reset!)).toBe(false);
    expect(await confirmChallenge(redis, "verification", "user", verification!)).toBe(true);
    expect(await confirmChallenge(redis, "verification", "user", verification!)).toBe(false);
  });

  it("enforces cooldown and invalidates the previous code upon replacement", async () => {
    const old = await createChallenge(redis, "verification", "user");
    expect(await createChallenge(redis, "verification", "user")).toBeNull();
    const cooldown = (await redis.keys("*cooldown*"))[0]!;
    await redis.del(cooldown);
    let replacement = await createChallenge(redis, "verification", "user");
    while (replacement === old) {
      await redis.del(cooldown);
      replacement = await createChallenge(redis, "verification", "user");
    }
    expect(await confirmChallenge(redis, "verification", "user", old!)).toBe(false);
    expect(await confirmChallenge(redis, "verification", "user", replacement!)).toBe(true);
  });

  it("locks after five wrong attempts and rejects expired challenges", async () => {
    const code = await createChallenge(redis, "verification", "user");
    const wrong = code === "0000" ? "0001" : "0000";
    for (let i = 0; i < 5; i++)
      expect(await confirmChallenge(redis, "verification", "user", wrong)).toBe(false);
    expect(await confirmChallenge(redis, "verification", "user", code!)).toBe(false);
    const reset = await createChallenge(redis, "password-reset", "user", "hash");
    const key = (await redis.keys("*password-reset*challenge*"))[0]!;
    await redis.del(key);
    expect(await confirmChallenge(redis, "password-reset", "user", reset!, "hash")).toBe(false);
  });

  it("allows only one concurrent issuance and one confirmation", async () => {
    const issued = await Promise.all(
      Array.from({ length: 10 }, () => createChallenge(redis, "verification", "user")),
    );
    const codes = issued.filter((code): code is string => code !== null);
    expect(codes).toHaveLength(1);
    const results = await Promise.all(
      Array.from({ length: 10 }, () => confirmChallenge(redis, "verification", "user", codes[0]!)),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("invalidates only the selected account and purpose", async () => {
    const verification = await createChallenge(redis, "verification", "user");
    const reset = await createChallenge(redis, "password-reset", "user", "hash");
    const other = await createChallenge(redis, "password-reset", "other", "hash");
    await invalidateChallenge(redis, "password-reset", "user");
    expect(await confirmChallenge(redis, "password-reset", "user", reset!, "hash")).toBe(false);
    expect(await confirmChallenge(redis, "verification", "user", verification!)).toBe(true);
    expect(await confirmChallenge(redis, "password-reset", "other", other!, "hash")).toBe(true);
  });

  it("rejects a reset code issued for an obsolete credential and consumes it", async () => {
    const code = await createChallenge(redis, "password-reset", "user", "old-hash");
    expect(await confirmChallenge(redis, "password-reset", "user", code!, "new-hash")).toBe(false);
    expect(await confirmChallenge(redis, "password-reset", "user", code!, "old-hash")).toBe(false);
  });

  it("permits reset only for verified active local accounts", () => {
    const eligible = { active: true, emailVerifiedAt: new Date(), passwordHash: "hash" };
    expect(isResetEligible(eligible)).toBe(true);
    expect(isResetEligible(null)).toBe(false);
    expect(isResetEligible({ ...eligible, active: false })).toBe(false);
    expect(isResetEligible({ ...eligible, emailVerifiedAt: null })).toBe(false);
    expect(isResetEligible({ ...eligible, passwordHash: null })).toBe(false);
  });
});
