-- Date de perte des droits PinBot, pour le délai de grâce avant effacement.
-- Ajout seulement.
ALTER TABLE "pinbots" ADD COLUMN "sansDroitDepuis" TIMESTAMP(3);
