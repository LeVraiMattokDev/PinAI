import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit } from "@/lib/ratelimit";

/**
 * Point de contrôle pour une supervision extérieure.
 *
 *   GET /api/sante  →  200 { "etat": "ok" }  ou  503 { "etat": "panne" }
 *
 * Sans authentification, sinon aucun service de surveillance ne pourrait
 * l'appeler — et sans rien qui renseigne un curieux : ni version, ni compte,
 * ni chaîne de connexion. Juste de quoi savoir si l'application répond et si
 * elle atteint sa base, ce qui est la panne à voir venir en premier.
 *
 * À brancher sur un service extérieur à la maison : depuis l'intérieur, une
 * coupure de ligne passerait pour un serveur en bonne santé.
 */

export const dynamic = "force-dynamic";

/** Au-delà, la base répond trop lentement pour que le service soit tenable. */
const DELAI_MS = 4000;

export async function GET(request: Request) {
  // Ouverte à tous, donc bornée : elle touche la base à chaque appel.
  const verdict = rateLimit(`sante:${clientIp(request)}`, 60, 60 * 1000);
  if (!verdict.ok) {
    return Response.json(
      { etat: "trop-vite" },
      {
        status: 429,
        headers: { "Retry-After": String(verdict.retryAfterSeconds) },
      },
    );
  }

  const depart = Date.now();
  let base: "ok" | "lente" | "injoignable" = "ok";

  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, rejette) =>
        setTimeout(() => rejette(new Error("délai dépassé")), DELAI_MS),
      ),
    ]);
    // Une base qui répond en deux secondes fonctionne, mais annonce déjà la
    // suite : on le dit sans crier à la panne.
    if (Date.now() - depart > 2000) base = "lente";
  } catch (erreur) {
    base = "injoignable";
    // L'alerte est bridée à une par quart d'heure : une supervision qui
    // interroge toutes les minutes ne transforme pas une panne en cent.
    journal.erreur("Base de données injoignable", erreur);
  }

  const ok = base !== "injoignable";
  return Response.json(
    { etat: ok ? "ok" : "panne", base, ms: Date.now() - depart },
    {
      status: ok ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    },
  );
}
