-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "quotaWarn80" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "quotaWarn95" BOOLEAN NOT NULL DEFAULT true;
