-- CreateEnum
CREATE TYPE "EmailAudience" AS ENUM ('TOUS', 'ABONNES', 'SANS_ABONNEMENT', 'FORFAIT');

-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "emailNews" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "email_campaigns" (
    "id" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "heading" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "ctaLabel" TEXT,
    "ctaHref" TEXT,
    "audience" "EmailAudience" NOT NULL,
    "planId" TEXT,
    "sent" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "sentById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "email_campaigns_createdAt_idx" ON "email_campaigns"("createdAt" DESC);
