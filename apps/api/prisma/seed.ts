import argon2 from "argon2";
import { PrismaClient } from "@prisma/client";
import { pathToFileURL } from "node:url";

type SeedEnvironment = {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  TEST_USER_EMAIL?: string;
  TEST_USER_PASSWORD?: string;
};

export async function seedTestUser(prisma: Pick<PrismaClient, "user">, env: SeedEnvironment) {
  if (env.NODE_ENV !== "development" && env.NODE_ENV !== "test") {
    throw new Error("Test user seed is only allowed in development or test environments");
  }

  const databaseUrl = new URL(env.DATABASE_URL ?? "");
  const databaseName = databaseUrl.pathname.slice(1);
  if (
    !["localhost", "127.0.0.1", "::1"].includes(databaseUrl.hostname) ||
    !["base", "base_test"].includes(databaseName)
  ) {
    throw new Error("Test user seed requires a local development or test database");
  }

  const email = env.TEST_USER_EMAIL?.trim().toLowerCase();
  const password = env.TEST_USER_PASSWORD;
  if (!email || !password) {
    throw new Error("Set TEST_USER_EMAIL and TEST_USER_PASSWORD before running the seed");
  }

  return prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name: "Usuário de teste",
      passwordHash: await argon2.hash(password),
    },
  });
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const user = await seedTestUser(prisma, process.env);
    console.info(`Usuário de teste disponível: ${user.email}`);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
