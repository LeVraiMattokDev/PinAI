import { requireAdmin } from "@/lib/admin";
import { lireImage } from "@/lib/data-url";
import { carteDe } from "@/lib/etudiant-demande";

type Params = { params: Promise<{ id: string }> };

/**
 * La photo de la carte d'étudiant jointe à une demande.
 *
 * Elle passe par une route, et non par un fichier dans `public/` : une carte
 * d'étudiant porte un nom, une photo et une date de naissance. Servie par son
 * adresse, elle serait lisible par quiconque la connaît, et indexable. Ici,
 * il faut être administrateur pour la voir.
 *
 * Elle disparaît avec la décision : une demande tranchée renvoie 404, et
 * c'est voulu.
 */
export async function GET(_request: Request, { params }: Params) {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const { id } = await params;
  const carte = await carteDe(id);
  if (!carte) {
    return Response.json(
      { error: "Aucune photo pour cette demande." },
      { status: 404 },
    );
  }

  const image = lireImage(carte);
  if (!image.ok) {
    return Response.json({ error: image.motif }, { status: 422 });
  }

  return new Response(new Uint8Array(image.octets), {
    headers: {
      "Content-Type": image.type,
      // Ni cache partagé, ni fichier laissé sur le disque du navigateur, ni
      // passage dans un moteur : c'est une pièce d'identité.
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Disposition": "inline",
    },
  });
}
