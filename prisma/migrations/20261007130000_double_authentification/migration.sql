-- Double authentification par application : uniquement des ajouts, que la
-- version en ligne ignore sans peine pendant le déploiement.
ALTER TABLE "users" ADD COLUMN "totpSecret" TEXT;
ALTER TABLE "users" ADD COLUMN "totpActif" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "users" ADD COLUMN "totpDernierPas" INTEGER;
ALTER TABLE "users" ADD COLUMN "totpCodesSecours" TEXT[] DEFAULT ARRAY[]::TEXT[];
