-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE');

-- CreateTable
CREATE TABLE "student_requests" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "StudentStatus" NOT NULL DEFAULT 'EN_ATTENTE',
    "etablissement" TEXT NOT NULL,
    "justification" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "decidedBy" TEXT,
    "motif" TEXT,

    CONSTRAINT "student_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "student_requests_userId_key" ON "student_requests"("userId");

-- CreateIndex
CREATE INDEX "student_requests_status_createdAt_idx" ON "student_requests"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "student_requests" ADD CONSTRAINT "student_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
