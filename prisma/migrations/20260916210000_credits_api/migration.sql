-- Crédits API, tarif public par assistant, et prix facturé par appel.
--
-- L'API cesse de puiser dans le quota de l'abonnement : elle se paie en
-- crédits prépayés, en euros. Le chat, lui, ne change pas.

-- ── Tarif public d'un assistant ─────────────────────────────────────────────
-- Micro-euros par million de jetons. Zéro des deux côtés : l'assistant n'est
-- pas proposé à l'API, quel que soit son statut public dans le chat.
ALTER TABLE "personas" ADD COLUMN "prixEntreeMicros" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "personas" ADD COLUMN "prixSortieMicros" INTEGER NOT NULL DEFAULT 0;

-- ── Ce qu'un appel a été facturé ────────────────────────────────────────────
-- Zéro pour le chat, couvert par l'abonnement.
ALTER TABLE "token_usage" ADD COLUMN "prixMicros" INTEGER NOT NULL DEFAULT 0;

-- ── Le compte de crédits ────────────────────────────────────────────────────
-- Le solde est une colonne et non la somme du journal : c'est ce qui permet de
-- débiter avec un UPDATE conditionnel, seule façon d'empêcher deux requêtes
-- simultanées de passer le compte en négatif.
CREATE TABLE "credit_accounts" (
  "id"             TEXT NOT NULL,
  "userId"         TEXT NOT NULL,
  "soldeMicros"    INTEGER NOT NULL DEFAULT 0,
  "seuilMicros"    INTEGER NOT NULL DEFAULT 0,
  "rechargeMicros" INTEGER NOT NULL DEFAULT 0,
  "createdAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"      TIMESTAMP(3) NOT NULL,
  CONSTRAINT "credit_accounts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "credit_accounts_userId_key" ON "credit_accounts"("userId");

ALTER TABLE "credit_accounts"
  ADD CONSTRAINT "credit_accounts_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TYPE "CreditEntryKind" AS ENUM ('ACHAT', 'USAGE', 'CADEAU', 'AJUSTEMENT');

CREATE TABLE "credit_entries" (
  "id"            TEXT NOT NULL,
  "accountId"     TEXT NOT NULL,
  "kind"          "CreditEntryKind" NOT NULL,
  "montantMicros" INTEGER NOT NULL,
  "reference"     TEXT,
  "libelle"       TEXT NOT NULL,
  "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "credit_entries_pkey" PRIMARY KEY ("id")
);

-- Une session Stripe ne doit créditer qu'une fois, même si le webhook est
-- rejoué : Stripe réessaie trois jours durant.
CREATE UNIQUE INDEX "credit_entries_accountId_kind_reference_key"
  ON "credit_entries"("accountId", "kind", "reference");
CREATE INDEX "credit_entries_accountId_createdAt_idx"
  ON "credit_entries"("accountId", "createdAt");

ALTER TABLE "credit_entries"
  ADD CONSTRAINT "credit_entries_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "credit_accounts"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
