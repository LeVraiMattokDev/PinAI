-- Distinguer la facturation de la provenance : une clé API PinCode utilise
-- les crédits tout en conservant le suivi PinCode.
ALTER TABLE "token_usage" ADD COLUMN "paidWithCredits" BOOLEAN NOT NULL DEFAULT false;

-- Les appels déjà facturés aux crédits ne doivent plus réduire le quota.
-- Les anciens appels PINCODE sans prix restent au forfait : on ne connaît
-- pas leur type d'accès et aucun débit rétroactif ne doit être inventé.
UPDATE "token_usage"
SET "paidWithCredits" = true
WHERE "kind" <> 'AJUSTEMENT'
  AND ("source" IN ('API', 'INTEGRATION') OR "prixMicros" > 0);
