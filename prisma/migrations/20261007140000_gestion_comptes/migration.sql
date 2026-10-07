-- Gestion des comptes depuis la console : uniquement des ajouts.

-- Forfait attribué à la main pour une durée.
ALTER TABLE "users" ADD COLUMN "planJusqua" TIMESTAMP(3);

-- Heures d'ordinateur données ou retirées par un administrateur.
CREATE TABLE "ordinateur_ajustements" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "raison" TEXT,
    "auteurId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ordinateur_ajustements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ordinateur_ajustements_userId_createdAt_idx" ON "ordinateur_ajustements"("userId", "createdAt");

ALTER TABLE "ordinateur_ajustements" ADD CONSTRAINT "ordinateur_ajustements_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
