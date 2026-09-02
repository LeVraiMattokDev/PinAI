import "server-only";

import { Prisma } from "@/generated/prisma/client";
import { FUSEAU } from "@/lib/dates";

/**
 * Début de la période de consommation d'un compte, calculé en base.
 *
 * Le pendant SQL de `debutDuCycle` : même règle — la date anniversaire de
 * l'abonnement, ou à défaut celle de la création du compte — pour les requêtes
 * qui doivent trancher sur tous les comptes à la fois, là où JavaScript
 * obligerait à les charger tous.
 *
 * Les horodatages sont stockés sans fuseau, en UTC. On les ramène à l'heure de
 * l'association avant de couper la journée, puis on repart en UTC pour
 * comparer : sans cela, un compte créé à 23 h 30 heure suisse verrait sa
 * période commencer la veille, et la console afficherait un chiffre que
 * l'intéressé ne voit pas.
 *
 * `+ interval '1 month'` ramène de lui-même un ancrage au 31 sur le dernier
 * jour d'un mois plus court, et l'on repart toujours de l'ancre : un cycle
 * ancré au 31 retrouve le 31 le mois suivant plutôt que de rester au 28.
 *
 * La requête appelante doit exposer `u` (users) et `s` (subscriptions).
 */
export const DEBUT_DE_PERIODE = Prisma.sql`
  (
    date_trunc(
      'day',
      coalesce(s."createdAt", u."createdAt") AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}
    )
    + (
        (
          extract(year from age(
            now() AT TIME ZONE ${FUSEAU},
            coalesce(s."createdAt", u."createdAt") AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}
          )) * 12
          + extract(month from age(
            now() AT TIME ZONE ${FUSEAU},
            coalesce(s."createdAt", u."createdAt") AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}
          ))
        )::int
      ) * interval '1 month'
  ) AT TIME ZONE ${FUSEAU} AT TIME ZONE 'UTC'`;
