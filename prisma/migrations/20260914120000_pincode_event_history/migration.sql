-- Additive migration: existing task summaries remain available.
ALTER TYPE "PinCodeTaskStatus" ADD VALUE 'WARNING';
ALTER TYPE "PinCodeTaskStatus" ADD VALUE 'BLOCKED';
ALTER TYPE "PinCodeTaskStatus" ADD VALUE 'WAITING';

ALTER TABLE "pincode_tasks"
  ADD COLUMN "providerErrorCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "clientVersion" TEXT,
  ADD COLUMN "platform" TEXT,
  ADD COLUMN "lastHeartbeatAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
UPDATE "pincode_tasks" SET "lastHeartbeatAt" = "updatedAt";
CREATE INDEX "pincode_tasks_lastHeartbeatAt_idx" ON "pincode_tasks"("lastHeartbeatAt");

CREATE TABLE "pincode_task_events" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "eventId" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "status" "PinCodeTaskStatus",
  "detail" TEXT,
  "error" TEXT,
  "stage" TEXT,
  "clientVersion" TEXT,
  "platform" TEXT,
  "assistantName" TEXT,
  "model" TEXT,
  "llmProvider" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "pincode_task_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pincode_task_events_taskId_fkey" FOREIGN KEY ("taskId")
    REFERENCES "pincode_tasks"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "pincode_task_events_taskId_eventId_key" ON "pincode_task_events"("taskId", "eventId");
CREATE INDEX "pincode_task_events_taskId_createdAt_id_idx" ON "pincode_task_events"("taskId", "createdAt", "id");
CREATE INDEX "pincode_task_events_createdAt_idx" ON "pincode_task_events"("createdAt");
