import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { COOKIE_LANGUE, langueDemandee, type Langue } from "@/lib/langue-rules";
import type { Zone } from "@/lib/textes";

/**
 * La langue de la requête en cours. Lue une fois par rendu : la mise en page,
 * la page et ses métadonnées la demandent chacune.
 */
export const langue = cache(async (): Promise<Langue> => {
  const [jar, h] = await Promise.all([cookies(), headers()]);
  return langueDemandee(jar.get(COOKIE_LANGUE)?.value, h.get("accept-language"));
});

/** Les textes d'une zone dans la langue de la requête, pour un composant serveur. */
export async function textesServeur<T>(zone: Zone<T>): Promise<T> {
  return zone[await langue()];
}
