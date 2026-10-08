import { auth } from "@/lib/auth";
import { fermerAppareil } from "@/lib/appareils";
import { textesServeur } from "@/lib/langue";
import { T_API_CHAT } from "@/lib/textes/api-chat";

type Params = { params: Promise<{ id: string }> };

/**
 * Ferme un appareil.
 *
 * Fermer celui d'où l'on parle est permis : c'est une déconnexion, et il n'y
 * a pas de raison de la refuser depuis cet écran-là. La réponse le dit, pour
 * que l'interface renvoie sur l'accueil plutôt que de rafraîchir une page à
 * laquelle le compte n'a plus accès.
 */
export async function DELETE(_request: Request, { params }: Params) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });
  }

  const { id } = await params;
  const ferme = await fermerAppareil(session.user.id, id);
  if (!ferme) {
    return Response.json({ error: (await textesServeur(T_API_CHAT)).appareilIntrouvable }, { status: 404 });
  }

  return Response.json({ ok: true, cetAppareil: id === session.user.deviceId });
}
