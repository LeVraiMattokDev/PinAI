import { isMediaDigest } from "@/lib/media";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ digest: string }> };

/**
 * Sert une illustration déposée depuis la console. La table est la source de
 * vérité : l'image survit donc aux déploiements, contrairement à un fichier
 * ajouté après coup dans `public/`.
 */
export async function GET(_request: Request, { params }: Params) {
  const { digest } = await params;
  if (!isMediaDigest(digest)) return new Response(null, { status: 404 });

  const asset = await prisma.mediaAsset.findUnique({
    where: { digest },
    select: { data: true, mediaType: true },
  });
  if (!asset) return new Response(null, { status: 404 });

  const entetes = new Headers({
    "Content-Type": asset.mediaType,
    // L'empreinte est dans l'URL : le contenu ne peut pas changer sous la
    // même adresse, donc un cache long est juste et évite de relire la base.
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    // `nosniff` ne protège que du type deviné ; il ne dit rien du type
    // déclaré. Ce cloisonnement, lui, vaut pour tout ce qui sort d'ici.
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });

  // Ouvert par navigation, un SVG n'est pas une image : c'est un document qui
  // exécute ses scripts, et il le ferait depuis notre propre origine. Le
  // téléversement n'en accepte plus, mais ceux déjà en base restent servis.
  if (asset.mediaType === "image/svg+xml") {
    entetes.set("Content-Disposition", "attachment");
  }

  return new Response(asset.data, { headers: entetes });
}
