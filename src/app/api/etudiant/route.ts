import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { deposerDemande } from "@/lib/etudiant-demande";
import { offreEtudiante } from "@/lib/etudiant";
import { imageAcceptable } from "@/lib/data-url";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

/**
 * Dépôt d'une demande de tarif étudiant.
 *
 * La remise ne se coche pas : elle se demande. La demande part en attente, et
 * un administrateur tranche depuis la console — c'est tout ce que cette route
 * fait, et c'est voulu : elle n'accorde rien.
 */

const schema = z.object({
  etablissement: z
    .string()
    .trim()
    .min(2, "Indiquez votre école ou votre université.")
    .max(160),
  justification: z.string().trim().max(600).optional(),
  /// Photo de la carte d'étudiant, en data URL. C'est la pièce qui permet de
  /// trancher : sans elle, il n'y a rien à examiner.
  // Le message est donné au type et pas seulement à la longueur : sans lui,
  // un champ absent renvoyait « expected string, received undefined » à
  // quelqu'un qui a simplement oublié sa photo.
  carte: z
    .string({ error: "Joignez une photo de votre carte d'étudiant." })
    .min(1, "Joignez une photo de votre carte d'étudiant."),
});

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) {
    return Response.json(
      { error: "Connectez-vous pour demander le tarif étudiant." },
      { status: 401 },
    );
  }

  // Redéposer une demande refusée est permis, en boucle ne l'est pas.
  const verdict = rateLimit(`etudiant:${userId}`, 5, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, "Trop de demandes. Réessayez plus tard.");
  }
  const parIp = rateLimit(`etudiant-ip:${clientIp(request)}`, 20, 60 * 60 * 1000);
  if (!parIp.ok) {
    return tooManyRequests(parIp, "Trop de demandes depuis cette connexion.");
  }

  // L'offre coupée depuis la console ferme aussi cette porte : sans cela, une
  // demande partirait en attente pour une remise qui n'existe plus.
  const offre = await offreEtudiante();
  if (!offre.actif) {
    return Response.json(
      { error: "Le tarif étudiant n'est pas proposé en ce moment." },
      { status: 400 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Requête invalide." },
      { status: 400 },
    );
  }

  const refus = imageAcceptable(parsed.data.carte);
  if (refus) return Response.json({ error: refus }, { status: 400 });

  const resultat = await deposerDemande(userId, parsed.data);
  if (!resultat.ok) {
    return Response.json({ error: resultat.motif }, { status: 409 });
  }

  return Response.json({ ok: true });
}
