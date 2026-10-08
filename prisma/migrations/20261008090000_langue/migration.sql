-- Langue d'affichage du compte, pour les e-mails envoyés hors visite.
ALTER TABLE "users" ADD COLUMN "langue" TEXT NOT NULL DEFAULT 'fr';
