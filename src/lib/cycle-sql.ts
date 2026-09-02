import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { FUSEAU } from "@/lib/dates";

/**
 * Début de la période de consommation d'un compte, calculé en base.
 *
 * Le pendant SQL de `debutDuCycle` : même règle, une semaine à partir de la
 * date anniversaire de l'abonnement, ou à défaut de la création du compte.
 * Il sert aux requêtes qui doivent trancher sur tous les comptes à la fois,
 * là où JavaScript obligerait à les charger tous.
 *
 * Les horodatages sont stockés sans fuseau, en UTC. On les ramène à l'heure de
 * l'association avant de couper la journée, puis on repart en UTC pour
 * comparer : sans cela, un compte créé à 23 h 30 heure suisse verrait sa
 * période commencer la veille, et la console afficherait un chiffre que
 * l'intéressé ne voit pas.
 *
 * Le nombre de semaines écoulées se compte sur des horodatages locaux, dont la
 * soustraction donne des jours civils : un changement d'heure au milieu ne
 * décale donc pas la borne.
 *
 * La requête appelante doit exposer `u` (users) et `s` (subscriptions).
 */
const ANCRE = Prisma.sql`
  date_trunc(
    'day',
    coalesce(s."createdAt", u."createdAt") AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}
  )`;

export const DEBUT_DE_PERIODE = Prisma.sql`
  (
    ${ANCRE}
    + (
        greatest(
          0,
          floor(
            extract(epoch from ((now() AT TIME ZONE ${FUSEAU}) - ${ANCRE})) / 604800
          )
        )::int
      ) * interval '7 days'
  ) AT TIME ZONE ${FUSEAU} AT TIME ZONE 'UTC'`;
