-- AlterTable
ALTER TABLE "personas" ADD COLUMN     "coefficient" DOUBLE PRECISION NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "token_usage" ADD COLUMN     "billedTokens" INTEGER NOT NULL DEFAULT 0;

-- Les lignes deja enregistrees comptaient pour leur valeur brute : on la
-- recopie, sinon tous les quotas repartiraient de zero au deploiement.
UPDATE "token_usage" SET "billedTokens" = "totalTokens";
