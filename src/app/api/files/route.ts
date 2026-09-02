import { auth } from "@/lib/auth";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import {
  MAX_OCTETS,
  extraireTexte,
  genreDuFichier,
} from "@/lib/documents";
import { journal } from "@/lib/journal";

/**
 * Lecture d'un document joint.
 *
 * Le fichier ne fait que passer : on en extrait le texte et on le rend au
 * navigateur, rien n'est écrit sur le disque du serveur. C'est le texte, et lui
 * seul, qui accompagnera le message.
 *
 * L'extraction se fait ici plutôt qu'au moment d'envoyer le message : lire un
 * PDF de dix mégaoctets prend quelques secondes, et les faire attendre avant la
 * réponse donnerait l'impression que le modèle rame.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Connexion requise." }, { status: 401 });
  }

  // Extraire un PDF coûte du processeur : on ne laisse pas un compte en lancer
  // cinquante à la suite.
  const limite = rateLimit(`files:${session.user.id}`, 20, 60_000);
  if (!limite.ok) {
    return Response.json(
      { error: "Trop de fichiers d'affilée. Réessayez dans une minute." },
      { status: 429 }
    );
  }

  // Seconde borne, par adresse : ouvrir plusieurs comptes contourne la
  // premiere, et extraire un PDF coute autrement plus cher qu'une requete.
  const parIp = rateLimit(`files-ip:${clientIp(request)}`, 60, 60_000);
  if (!parIp.ok) {
    return tooManyRequests(
      parIp,
      "Trop de fichiers depuis cette connexion. Patientez un instant."
    );
  }

  const formulaire = await request.formData().catch(() => null);
  const fichier = formulaire?.get("fichier");
  if (!(fichier instanceof File)) {
    return Response.json({ error: "Aucun fichier reçu." }, { status: 400 });
  }

  if (fichier.size > MAX_OCTETS) {
    return Response.json(
      { error: `« ${fichier.name} » dépasse 15 Mo.` },
      { status: 413 }
    );
  }

  if (!genreDuFichier(fichier.name, fichier.type)) {
    return Response.json(
      {
        error: `« ${fichier.name} » n'est pas un format lisible. PDF, Word, texte, Markdown, CSV ou JSON.`,
      },
      { status: 415 }
    );
  }

  try {
    const { texte, tronque } = await extraireTexte(
      fichier.name,
      fichier.type,
      await fichier.arrayBuffer()
    );

    if (!texte.trim()) {
      return Response.json(
        {
          error: `« ${fichier.name} » ne contient aucun texte lisible. Un PDF scanné est une image de page : il faudrait une reconnaissance de caractères, que PinAI ne fait pas.`,
        },
        { status: 422 }
      );
    }

    return Response.json({
      nom: fichier.name,
      octets: fichier.size,
      texte,
      tronque,
    });
  } catch (error) {
    journal.erreur("Lecture de document impossible", error);
    return Response.json(
      { error: `« ${fichier.name} » n'a pas pu être lu.` },
      { status: 422 }
    );
  }
}
