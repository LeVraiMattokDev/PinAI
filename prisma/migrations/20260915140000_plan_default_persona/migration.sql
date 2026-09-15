-- Assistant proposé d'emblée aux comptes d'un forfait.
--
-- `ON DELETE SET NULL` : supprimer un assistant ne doit ni bloquer la
-- suppression, ni casser la résolution — le forfait retombe simplement sur
-- l'assistant marqué par défaut globalement.
ALTER TABLE "plans" ADD COLUMN "defaultPersonaId" TEXT;

ALTER TABLE "plans"
  ADD CONSTRAINT "plans_defaultPersonaId_fkey"
  FOREIGN KEY ("defaultPersonaId") REFERENCES "personas"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "plans_defaultPersonaId_idx" ON "plans"("defaultPersonaId");
