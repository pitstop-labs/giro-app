import { createHash, randomInt } from "node:crypto";
import type { Redis } from "ioredis";

type Purpose = "verification" | "password-reset";
const digest = (code: string) => createHash("sha256").update(code).digest("hex");
const keys = (purpose: Purpose, userId: string) => {
  const identity = createHash("sha256").update(userId).digest("hex");
  return [`auth:${purpose}:${identity}:challenge`, `auth:${purpose}:${identity}:cooldown`];
};

export async function createChallenge(
  redis: Redis,
  purpose: Purpose,
  userId: string,
  credential?: string,
): Promise<string | null> {
  if (purpose === "password-reset" && !credential)
    throw new Error("Reset challenge requires credential version");
  const [challenge, cooldown] = keys(purpose, userId);
  const codeLength = purpose === "verification" ? 4 : 6;
  while (true) {
    const code = randomInt(purpose === "verification" ? 10_000 : 1_000_000)
      .toString()
      .padStart(codeLength, "0");
    const luaResult = await redis.eval(
      `
      if redis.call('EXISTS', KEYS[2]) == 1 then
        return 0
      end
      if redis.call('HGET', KEYS[1], 'code') == ARGV[1] then
        return 2
      end
      redis.call('DEL', KEYS[1])
      redis.call('HSET', KEYS[1], 'code', ARGV[1], 'attempts', 0, 'credential', ARGV[2])
      redis.call('EXPIRE', KEYS[1], 600)
      redis.call('SET', KEYS[2], '1', 'EX', 60)
      return 1
    `,
      2,
      challenge,
      cooldown,
      digest(code),
      credential ? digest(credential) : "",
    );
    if (luaResult === 0) return null;
    if (luaResult === 1) return code;
  }
}

export async function confirmChallenge(
  redis: Redis,
  purpose: Purpose,
  userId: string,
  code: string,
  credential?: string,
): Promise<boolean> {
  if (purpose === "password-reset" && !credential)
    throw new Error("Reset challenge requires credential version");
  const [challenge] = keys(purpose, userId);
  const result = await redis.eval(
    `
    local stored = redis.call('HGET', KEYS[1], 'code')
    if not stored then return 0 end
    if redis.call('HGET', KEYS[1], 'credential') ~= ARGV[2] then redis.call('DEL', KEYS[1]); return 0 end
    if stored == ARGV[1] then redis.call('DEL', KEYS[1]); return 1 end
    if redis.call('HINCRBY', KEYS[1], 'attempts', 1) >= 5 then redis.call('DEL', KEYS[1]) end
    return 0
  `,
    1,
    challenge,
    digest(code),
    credential ? digest(credential) : "",
  );
  return result === 1;
}

export async function invalidateChallenge(
  redis: Redis,
  purpose: Purpose,
  userId: string,
): Promise<void> {
  const [challenge] = keys(purpose, userId);
  await redis.del(challenge!);
}

export function isResetEligible(
  user: { active: boolean; emailVerifiedAt: Date | null; passwordHash: string | null } | null,
): boolean {
  return !!(user?.active && user.emailVerifiedAt && user.passwordHash);
}
