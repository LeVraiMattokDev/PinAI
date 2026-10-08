import { auth } from "@/lib/auth";
import { fermerLesAutres, listerAppareils } from "@/lib/appareils";
import { textesServeur } from "@/lib/langue";
import { T_API_CHAT } from "@/lib/textes/api-chat";

/**
 * Les appareils sur lesquels le compte est ouvert.
 *
 * GET liste, DELETE ferme tout sauf celui d'où vient la demande — c'est le
 * geste qu'on cherche quand on a un doute : reprendre la main partout sans se
 * déconnecter soi-même au passage.
 */

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });
  }

  const appareils = await listerAppareils(session.user.id);
  return Response.json({
    courant: session.user.deviceId,
    appareils,
  });
}

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });
  }

  const fermes = await fermerLesAutres(
    session.user.id,
    session.user.deviceId ?? null,
  );
  return Response.json({ fermes });
}
