import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { requireAdmin } from "@/lib/admin";

/**
 * Téléversement d'une image d'illustration, depuis la console.
 *
 * Le fichier est écrit dans `public/televerse`, d'où Next le sert directement.
 * Deux raisons de préférer le disque à la base : une image de deux cents
 * kilooctets rangée en base64 dans un document éditorial le triple, et ce
 * document est relu à chaque page.
 *
 * Le nom vient de l'empreinte du contenu : deux envois de la même image ne
 * font qu'un fichier, et le nom d'origine — souvent « IMG_4821.jpg » — ne se
 * retrouve pas dans une URL publique.
 *
 * À savoir : ces fichiers vivent sur le serveur, pas dans le dépôt. Une
 * réinstallation ailleurs repart sans eux. `npm run deploy` ne les touche pas,
 * il ne nettoie que `.next`.
 */

const MAX_OCTETS = 5 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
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

  const extension = EXTENSIONS[fichier.type];
  if (!extension) {
    return Response.json(
      { error: "Formats acceptés : PNG, JPEG, WebP, GIF, AVIF, SVG." },
      { status: 415 }
    );
  }

  const donnees = Buffer.from(await fichier.arrayBuffer());
  const nom =
    createHash("sha256").update(donnees).digest("hex").slice(0, 16) +
    "." +
    extension;

  const dossier = join(process.cwd(), "public", "televerse");
  await mkdir(dossier, { recursive: true });
  await writeFile(join(dossier, nom), donnees);

  return Response.json({ url: `/televerse/${nom}`, octets: fichier.size });
}
