import { currentUserId } from "@/lib/auth";
import { revokeOAuthAuthorization } from "@/lib/oauth";

type Params = { params: Promise<{ id: string }> };
export async function DELETE(_request: Request, { params }: Params) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Connexion requise." }, { status: 401 });
  const { id } = await params;
  const revoked = await revokeOAuthAuthorization(userId, id);
  return revoked ? Response.json({ ok: true }) : Response.json({ error: "Autorisation introuvable." }, { status: 404 });
}
