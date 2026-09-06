ALTER TABLE "conversations" ADD COLUMN "pinned" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "conversations_userId_pinned_updatedAt_idx" ON "conversations"("userId", "pinned", "updatedAt" DESC);
