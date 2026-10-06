-- PinBot : l'agent toujours en ligne. Ajouts seulement : le code en ligne
-- ignore ces tables et ces colonnes, la migration peut donc précéder le build.


-- AlterEnum
ALTER TYPE "UsageKind" ADD VALUE 'AGENT';

-- AlterEnum
ALTER TYPE "UsageSource" ADD VALUE 'PINBOT';

-- AlterTable
ALTER TABLE "personas" ADD COLUMN     "vision" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "plans" ADD COLUMN     "pinbotHeuresMois" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "pinbotInclus" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "pinbots" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "nom" TEXT NOT NULL DEFAULT 'PinBot',
    "consignes" TEXT NOT NULL DEFAULT '',
    "personaId" TEXT,
    "prochainSeq" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pinbots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinbot_messages" (
    "id" TEXT NOT NULL,
    "pinbotId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "tacheId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pinbot_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinbot_evenements" (
    "id" TEXT NOT NULL,
    "pinbotId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "donnees" JSONB NOT NULL DEFAULT '{}',
    "tacheId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pinbot_evenements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinbot_taches" (
    "id" TEXT NOT NULL,
    "pinbotId" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'en_file',
    "declencheur" TEXT NOT NULL DEFAULT 'utilisateur',
    "routineId" TEXT,
    "bailDe" TEXT,
    "bailJusqua" TIMESTAMP(3),
    "bailFence" INTEGER NOT NULL DEFAULT 0,
    "etat" JSONB,
    "tours" INTEGER NOT NULL DEFAULT 0,
    "erreur" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "debut" TIMESTAMP(3),
    "fin" TIMESTAMP(3),

    CONSTRAINT "pinbot_taches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinbot_accords" (
    "id" TEXT NOT NULL,
    "tacheId" TEXT NOT NULL,
    "outil" TEXT NOT NULL,
    "demande" JSONB NOT NULL,
    "motif" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'en_attente',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decideAt" TIMESTAMP(3),

    CONSTRAINT "pinbot_accords_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinbot_routines" (
    "id" TEXT NOT NULL,
    "pinbotId" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "consigne" TEXT NOT NULL,
    "crons" TEXT[],
    "fuseau" TEXT NOT NULL DEFAULT 'Europe/Zurich',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "prochaineExecution" TIMESTAMP(3),
    "derniereExecution" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pinbot_routines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pinbot_notes" (
    "id" TEXT NOT NULL,
    "pinbotId" TEXT NOT NULL,
    "contenu" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pinbot_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordinateurs" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "etat" TEXT NOT NULL DEFAULT 'arrete',
    "derniereActivite" TIMESTAMP(3),
    "controleBail" TEXT,
    "controleJusqua" TIMESTAMP(3),
    "generation" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ordinateurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions_ordinateur" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "debut" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fin" TIMESTAMP(3),

    CONSTRAINT "sessions_ordinateur_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pinbots_userId_key" ON "pinbots"("userId");

-- CreateIndex
CREATE INDEX "pinbot_messages_pinbotId_createdAt_idx" ON "pinbot_messages"("pinbotId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "pinbot_evenements_pinbotId_seq_key" ON "pinbot_evenements"("pinbotId", "seq");

-- CreateIndex
CREATE INDEX "pinbot_taches_statut_createdAt_idx" ON "pinbot_taches"("statut", "createdAt");

-- CreateIndex
CREATE INDEX "pinbot_taches_pinbotId_statut_idx" ON "pinbot_taches"("pinbotId", "statut");

-- CreateIndex
CREATE INDEX "pinbot_accords_tacheId_idx" ON "pinbot_accords"("tacheId");

-- CreateIndex
CREATE INDEX "pinbot_routines_active_prochaineExecution_idx" ON "pinbot_routines"("active", "prochaineExecution");

-- CreateIndex
CREATE INDEX "pinbot_notes_pinbotId_idx" ON "pinbot_notes"("pinbotId");

-- CreateIndex
CREATE UNIQUE INDEX "ordinateurs_userId_key" ON "ordinateurs"("userId");

-- CreateIndex
CREATE INDEX "sessions_ordinateur_userId_debut_idx" ON "sessions_ordinateur"("userId", "debut");

-- AddForeignKey
ALTER TABLE "pinbots" ADD CONSTRAINT "pinbots_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinbot_messages" ADD CONSTRAINT "pinbot_messages_pinbotId_fkey" FOREIGN KEY ("pinbotId") REFERENCES "pinbots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinbot_evenements" ADD CONSTRAINT "pinbot_evenements_pinbotId_fkey" FOREIGN KEY ("pinbotId") REFERENCES "pinbots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinbot_taches" ADD CONSTRAINT "pinbot_taches_pinbotId_fkey" FOREIGN KEY ("pinbotId") REFERENCES "pinbots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinbot_accords" ADD CONSTRAINT "pinbot_accords_tacheId_fkey" FOREIGN KEY ("tacheId") REFERENCES "pinbot_taches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinbot_routines" ADD CONSTRAINT "pinbot_routines_pinbotId_fkey" FOREIGN KEY ("pinbotId") REFERENCES "pinbots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pinbot_notes" ADD CONSTRAINT "pinbot_notes_pinbotId_fkey" FOREIGN KEY ("pinbotId") REFERENCES "pinbots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordinateurs" ADD CONSTRAINT "ordinateurs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions_ordinateur" ADD CONSTRAINT "sessions_ordinateur_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

