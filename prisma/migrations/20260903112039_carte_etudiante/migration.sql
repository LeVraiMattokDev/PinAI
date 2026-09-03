-- AlterTable
ALTER TABLE "student_requests" ADD COLUMN     "carte" TEXT,
ADD COLUMN     "carteRecue" BOOLEAN NOT NULL DEFAULT false;
