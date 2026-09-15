import { createHash } from "node:crypto";

import { requireAdmin } from "@/lib/admin";
import { mediaUrl } from "@/lib/media";
import { prisma } from "@/lib/prisma";

/**
 * Téléversement d'une image d'illustration, depuis la console.
 *
 * Les octets vivent dans une table dédiée plutôt que dans `public/` : un
 * fichier laissé dans le répertoire du build disparaît facilement lors d'une
 * réinstallation ou d'un changement de machine, alors que le document qui y
 * fait référence reste en base et se met à afficher une image cassée.
 *
 * Le nom vient de l'empreinte du contenu : deux envois de la même image ne
 * font qu'un fichier, et le nom d'origine — souvent « IMG_4821.jpg » — ne se
 * retrouve pas dans une URL publique.
 *
 * L'adresse contient l'empreinte : elle ne change jamais pour un même contenu
 * et peut donc être mise en cache agressivement par le navigateur.
 */

const MAX_OCTETS = 5 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  // Pas de SVG : servi depuis notre origine, il est rendu comme un document
  // et exécute ses scripts. Une illustration ne vaut pas ce risque.
};

export async function POST(request: Request) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const formulaire = await request.formData().catch(() => null);
  const fichier = formulaire?.get("fichier");
  if (!(fichier instanceof File)) {
    return Response.json({ error: "Aucun fichier reçu." }, { status: 400 });
  }

  if (fichier.size > MAX_OCTETS) {
    return Response.json(
      { error: `« ${fichier.name} » dépasse 5 Mo.` },
      { status: 413 }
    );
  }

  if (!EXTENSIONS[fichier.type]) {
    return Response.json(
      { error: "Formats acceptés : PNG, JPEG, WebP, GIF, AVIF, SVG." },
      { status: 415 }
    );
  }

  const donnees = Buffer.from(await fichier.arrayBuffer());
  const digest = createHash("sha256").update(donnees).digest("hex");
  await prisma.mediaAsset.upsert({
    where: { digest },
    create: { digest, mediaType: fichier.type, data: donnees },
    // La même empreinte signifie les mêmes octets : ne pas les réécrire évite
    // une écriture lourde lorsque l'image est réutilisée dans plusieurs pages.
    update: {},
  });

  return Response.json({ url: mediaUrl(digest), octets: fichier.size });
}
