ALTER TABLE "conversations" ADD COLUMN "archivedAt" TIMESTAMP(3);
CREATE INDEX "conversations_userId_archivedAt_updatedAt_idx" ON "conversations"("userId", "archivedAt", "updatedAt" DESC);
