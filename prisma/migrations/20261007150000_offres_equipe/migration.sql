-- Offres sur mesure : un forfait peut être réservé à une équipe.
ALTER TABLE "plans" ADD COLUMN "organizationId" TEXT;
CREATE INDEX "plans_organizationId_idx" ON "plans"("organizationId");
ALTER TABLE "plans" ADD CONSTRAINT "plans_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
