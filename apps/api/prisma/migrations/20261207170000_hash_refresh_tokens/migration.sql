CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE "sessions" ADD COLUMN "refresh_token_hash" TEXT;

UPDATE "sessions"
SET "refresh_token_hash" = encode(digest("refresh_token", 'sha256'), 'hex');

DROP INDEX "sessions_refresh_token_idx";
ALTER TABLE "sessions" DROP COLUMN "refresh_token";
ALTER TABLE "sessions" ALTER COLUMN "refresh_token_hash" SET NOT NULL;

CREATE INDEX "sessions_refresh_token_hash_idx" ON "sessions"("refresh_token_hash");
