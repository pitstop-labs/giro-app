ALTER TABLE "sessions" DROP CONSTRAINT "sessions_user_id_fkey";

ALTER TABLE "users" RENAME COLUMN "password" TO "password_hash";
ALTER TABLE "users" ALTER COLUMN "password_hash" DROP NOT NULL;
ALTER TABLE "users" ALTER COLUMN "id" TYPE UUID USING "id"::uuid;
ALTER TABLE "users" ADD COLUMN "google_sub" TEXT;
ALTER TABLE "users" ADD COLUMN "phone" TEXT;
ALTER TABLE "users" ADD COLUMN "email_verified_at" TIMESTAMPTZ(6);
ALTER TABLE "users" ADD COLUMN "phone_verified_at" TIMESTAMPTZ(6);
ALTER TABLE "users" ALTER COLUMN "created_at" TYPE TIMESTAMPTZ(6) USING "created_at" AT TIME ZONE 'UTC';
ALTER TABLE "users" ALTER COLUMN "updated_at" TYPE TIMESTAMPTZ(6) USING "updated_at" AT TIME ZONE 'UTC';

ALTER TABLE "sessions" ALTER COLUMN "id" TYPE UUID USING "id"::uuid;
ALTER TABLE "sessions" ALTER COLUMN "user_id" TYPE UUID USING "user_id"::uuid;
ALTER TABLE "sessions" ALTER COLUMN "expires_at" TYPE TIMESTAMPTZ(6) USING "expires_at" AT TIME ZONE 'UTC';
ALTER TABLE "sessions" ALTER COLUMN "revoked_at" TYPE TIMESTAMPTZ(6) USING "revoked_at" AT TIME ZONE 'UTC';
ALTER TABLE "sessions" ALTER COLUMN "created_at" TYPE TIMESTAMPTZ(6) USING "created_at" AT TIME ZONE 'UTC';

CREATE UNIQUE INDEX "users_google_sub_key" ON "users"("google_sub");
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
