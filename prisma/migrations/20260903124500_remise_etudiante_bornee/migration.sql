-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "etudiantEligible" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "student_requests" ADD COLUMN     "expiresAt" TIMESTAMP(3);

-- La remise ne vaut plus que sur les premiers paliers. Reprise unique de
-- l'existant : les deux forfaits payants publics les moins chers gardent
-- l'offre, les plus chers la perdent. La regle vit ensuite dans la console,
-- une case par forfait.
UPDATE "plans" SET "etudiantEligible" = true
WHERE "id" IN (
  SELECT "id" FROM "plans"
  WHERE "isPublic" = true AND "priceMonthlyCents" > 0
  ORDER BY "priceMonthlyCents" ASC, "position" ASC
  LIMIT 2
);

-- Les droits deja accordes courent douze mois a partir de la decision. Ceux
-- tranches il y a plus longtemps arrivent donc a echeance tout de suite :
-- c'est le sens de la mesure, et une nouvelle attestation les rouvre.
UPDATE "student_requests"
SET "expiresAt" = COALESCE("decidedAt", "createdAt") + INTERVAL '12 months'
WHERE "status" = 'ACCEPTEE';
