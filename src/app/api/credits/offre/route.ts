import { currentUserId } from "@/lib/auth";
import { soldeDeCredits } from "@/lib/credits";
import { accorderOffre } from "@/lib/offre-credits";
import { textesServeur } from "@/lib/langue";
import { T_API_CONSOLE } from "@/lib/textes/api-console";

/**
 * Réclamer les crédits de bienvenue.
 *
 * Le montant n'est pas reçu du navigateur : il est lu dans le document
 * « Console API ». Un client qui demanderait cent euros obtient ce que la
 * console a réglé, ou rien.
 */
export async function POST() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CONSOLE)).nonConnecte }, { status: 401 });

  const accorde = await accorderOffre(userId);
  // Un refus n'est pas une erreur : l'offre est close, ou déjà prise. Dans les
  // deux cas la bonne réponse est le solde à jour, et une fenêtre qui se ferme.
  return Response.json({ accorde, soldeMicros: await soldeDeCredits(userId) });
}
