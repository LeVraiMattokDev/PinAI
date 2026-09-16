-- Le quota passe des jetons à l'argent.
--
-- OpenRouter renvoie le coût réel de chaque appel (`usage.cost`, déjà demandé
-- par llm.ts). On le compte désormais, et le forfait porte un budget mensuel
-- plutôt qu'un nombre de jetons pondéré par un coefficient deviné.
--
-- La conversion utilise la même constante des deux côtés — 0,3 µ$ par jeton
-- facturé, le prix de référence — afin que la jauge de chaque compte reste
-- exactement la même à la bascule : `coût / budget` vaut `jetons / quota`.
-- Seule la provenance du chiffre change.

-- ── Forfaits ────────────────────────────────────────────────────────────────

ALTER TABLE "plans" ADD COLUMN "budgetMensuelCents" INTEGER NOT NULL DEFAULT 0;

-- 0,3 µ$ par jeton facturé, puis 365,25 / 12 / 7 semaines par mois, puis
-- micro-dollars vers centimes. 0 reste 0 : un budget nul veut dire illimité,
-- comme le quota nul avant lui.
UPDATE "plans"
   SET "budgetMensuelCents" = ROUND("tokenQuota" * 0.3 * (365.25 / 12 / 7) / 10000);

ALTER TABLE "plans" DROP COLUMN "tokenQuota";

-- ── Consommation ────────────────────────────────────────────────────────────

ALTER TABLE "token_usage" ADD COLUMN "coutMicros" INTEGER NOT NULL DEFAULT 0;
-- Faux pour tout l'existant : aucune de ces lignes n'a de coût mesuré, elles
-- sont reconstruites. La console doit pouvoir dire ce qui est un chiffre et
-- ce qui est une supposition.
ALTER TABLE "token_usage" ADD COLUMN "coutMesure" BOOLEAN NOT NULL DEFAULT false;

UPDATE "token_usage" SET "coutMicros" = ROUND("billedTokens" * 0.3);
