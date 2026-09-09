CREATE TYPE "PendingOrganizationCheckoutStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- Une intention de paiement n'est pas une équipe : aucun membre, siège ou
-- document Team n'est créé avant la confirmation Stripe.
CREATE TABLE "pending_organization_checkouts" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "seats" JSONB NOT NULL,
  "status" "PendingOrganizationCheckoutStatus" NOT NULL DEFAULT 'PENDING',
  "stripeCheckoutSessionId" TEXT,
  "stripeSubscriptionId" TEXT,
  "organizationId" TEXT,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "pending_organization_checkouts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "pending_organization_checkouts_stripeCheckoutSessionId_key"
ON "pending_organization_checkouts"("stripeCheckoutSessionId");
CREATE UNIQUE INDEX "pending_organization_checkouts_stripeSubscriptionId_key"
ON "pending_organization_checkouts"("stripeSubscriptionId");
CREATE UNIQUE INDEX "pending_organization_checkouts_organizationId_key"
ON "pending_organization_checkouts"("organizationId");
CREATE INDEX "pending_organization_checkouts_ownerId_status_createdAt_idx"
ON "pending_organization_checkouts"("ownerId", "status", "createdAt" DESC);

ALTER TABLE "pending_organization_checkouts"
ADD CONSTRAINT "pending_organization_checkouts_ownerId_fkey"
FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "pending_organization_checkouts"
ADD CONSTRAINT "pending_organization_checkouts_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
