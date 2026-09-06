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

  return new Response(asset.data, {
    headers: {
      "Content-Type": asset.mediaType,
      // L'empreinte est dans l'URL : le contenu ne peut pas changer sous la
      // même adresse, donc un cache long est juste et évite de relire la base.
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
