CREATE TYPE "PinCodeTaskStatus" AS ENUM ('RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED');

CREATE TABLE "pincode_tasks" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "clientTaskId" TEXT NOT NULL,
    "sessionId" TEXT,
    "task" TEXT NOT NULL,
    "status" "PinCodeTaskStatus" NOT NULL DEFAULT 'RUNNING',
    "assistantId" TEXT,
    "assistantName" TEXT,
    "model" TEXT,
    "llmProvider" TEXT,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "toolErrorCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "errorStage" TEXT,
    "durationMs" INTEGER,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pincode_tasks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "pincode_tasks_userId_clientTaskId_key" ON "pincode_tasks"("userId", "clientTaskId");
CREATE INDEX "pincode_tasks_startedAt_idx" ON "pincode_tasks"("startedAt" DESC);
CREATE INDEX "pincode_tasks_status_updatedAt_idx" ON "pincode_tasks"("status", "updatedAt" DESC);

ALTER TABLE "pincode_tasks" ADD CONSTRAINT "pincode_tasks_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
