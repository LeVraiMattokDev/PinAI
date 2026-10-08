import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { deposerDemande } from "@/lib/etudiant-demande";
import { offreEtudiante } from "@/lib/etudiant";
import { imageAcceptable } from "@/lib/data-url";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { textesServeur } from "@/lib/langue";
import { T_ERREURS_COMPTE } from "@/lib/textes/erreurs-compte";

/**
 * Dépôt d'une demande de tarif étudiant.
 *
 * La remise ne se coche pas : elle se demande. La demande part en attente, et
 * un administrateur tranche depuis la console — c'est tout ce que cette route
 * fait, et c'est voulu : elle n'accorde rien.
 */

// Le schéma vit hors de la requête : il porte les messages français, qui
// servent de clés et sont rendus dans la langue de la requête plus bas.
const FR = T_ERREURS_COMPTE.fr.etudiant;

const schema = z.object({
  etablissement: z
    .string()
    .trim()
    .min(2, FR.etablissement)
    .max(160),
  justification: z.string().trim().max(600).optional(),
  /// Photo de la carte d'étudiant, en data URL. C'est la pièce qui permet de
  /// trancher : sans elle, il n'y a rien à examiner.
  // Le message est donné au type et pas seulement à la longueur : sans lui,
  // un champ absent renvoyait « expected string, received undefined » à
  // quelqu'un qui a simplement oublié sa photo.
  carte: z
    .string({ error: FR.carte })
    .min(1, FR.carte),
});

function messageDuChamp(message: string | undefined, t: (typeof T_ERREURS_COMPTE)["fr"]) {
  if (message === FR.etablissement) return t.etudiant.etablissement;
  if (message === FR.carte) return t.etudiant.carte;
  return t.requeteInvalide;
}

export async function POST(request: Request) {
  const t = await textesServeur(T_ERREURS_COMPTE);
  const userId = await currentUserId();
  if (!userId) {
    return Response.json(
      { error: t.etudiant.connexion },
      { status: 401 },
    );
  }

  // Redéposer une demande refusée est permis, en boucle ne l'est pas.
  const verdict = rateLimit(`etudiant:${userId}`, 5, 60 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, t.etudiant.tropDeDemandes);
  }
  const parIp = rateLimit(`etudiant-ip:${clientIp(request)}`, 20, 60 * 60 * 1000);
  if (!parIp.ok) {
    return tooManyRequests(parIp, t.etudiant.tropDeDemandesIp);
  }

  // L'offre coupée depuis la console ferme aussi cette porte : sans cela, une
  // demande partirait en attente pour une remise qui n'existe plus.
  const offre = await offreEtudiante();
  if (!offre.actif) {
    return Response.json(
      { error: t.facturation.etudiantFerme },
      { status: 400 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: messageDuChamp(parsed.error.issues[0]?.message, t) },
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
