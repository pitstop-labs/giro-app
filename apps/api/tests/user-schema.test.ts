import { afterAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

afterAll(async () => prisma.$disconnect());

describe("users schema", () => {
  it("supports password and Google identities on the same UUID user row", async () => {
    const columns = await prisma.$queryRaw<Array<{ column_name: string; data_type: string; is_nullable: string }>>`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
    `;
    const byName = new Map(columns.map((column) => [column.column_name, column]));

    expect(byName.get("id")?.data_type).toBe("uuid");
    expect(byName.get("password_hash")).toMatchObject({ data_type: "text", is_nullable: "YES" });
    expect(byName.get("google_sub")).toMatchObject({ data_type: "text", is_nullable: "YES" });
    expect(byName.get("phone")).toMatchObject({ data_type: "text", is_nullable: "YES" });
    expect(byName.get("email_verified_at")?.data_type).toBe("timestamp with time zone");
    expect(byName.get("phone_verified_at")?.data_type).toBe("timestamp with time zone");
    expect(byName.get("active")?.data_type).toBe("boolean");
    expect(byName.get("created_at")?.data_type).toBe("timestamp with time zone");
    expect(byName.get("updated_at")?.data_type).toBe("timestamp with time zone");
  });
});
