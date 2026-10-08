import { currentUserId } from "@/lib/auth";
import { revokeOAuthAuthorization } from "@/lib/oauth";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

type Params = { params: Promise<{ id: string }> };
export async function DELETE(_request: Request, { params }: Params) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: t.connexionRequise }, { status: 401 });
  const { id } = await params;
  const revoked = await revokeOAuthAuthorization(userId, id);
  return revoked ? Response.json({ ok: true }) : Response.json({ error: t.oauth.introuvable }, { status: 404 });
}
