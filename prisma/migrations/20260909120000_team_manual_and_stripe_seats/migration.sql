CREATE TYPE "OrganizationSeatBillingSource" AS ENUM ('STRIPE', 'MANUAL');
CREATE TYPE "OrganizationSeatPurchaseStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

ALTER TABLE "organization_seats"
ADD COLUMN "billingSource" "OrganizationSeatBillingSource" NOT NULL DEFAULT 'STRIPE';

-- Les sièges d'une équipe déjà activée sans souscription Stripe ont
-- été validés manuellement. Ils ne doivent jamais être refacturés lors
-- du prochain achat effectué par le propriétaire.
UPDATE "organization_seats" AS seat
SET "billingSource" = 'MANUAL'
FROM "organization_billings" AS billing
WHERE billing."organizationId" = seat."organizationId"
  AND billing."stripeSubscriptionId" IS NULL
  AND billing."status" IN ('active', 'trialing', 'past_due');

CREATE TABLE "organization_seat_purchases" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "requestedById" TEXT NOT NULL,
  "items" JSONB NOT NULL,
  "status" "OrganizationSeatPurchaseStatus" NOT NULL DEFAULT 'PENDING',
  "stripeCheckoutSessionId" TEXT,
  "stripeSubscriptionId" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "organization_seat_purchases_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "organization_seat_purchases_stripeCheckoutSessionId_key"
ON "organization_seat_purchases"("stripeCheckoutSessionId");
CREATE INDEX "organization_seat_purchases_organizationId_createdAt_idx"
ON "organization_seat_purchases"("organizationId", "createdAt" DESC);

ALTER TABLE "organization_seat_purchases"
ADD CONSTRAINT "organization_seat_purchases_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
