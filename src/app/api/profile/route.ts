import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { textesServeur } from "@/lib/langue";
import { T_API_CHAT } from "@/lib/textes/api-chat";

const schema = z.object({
  name: z.string().trim().min(1).max(80).nullable().optional(),
});

/** Mise à jour du profil. L'e-mail n'est pas modifiable ici : il sert
 *  d'identifiant de connexion et demanderait une revérification. */
export async function PATCH(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: (await textesServeur(T_API_CHAT)).nonConnecte }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: (await textesServeur(T_API_CHAT)).requeteInvalide }, { status: 400 });
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: { name: parsed.data.name ?? null },
    select: { id: true, name: true, email: true },
  });

  return Response.json({ user });
}
