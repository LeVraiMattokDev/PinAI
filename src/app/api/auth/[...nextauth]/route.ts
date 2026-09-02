import type { NextRequest } from "next/server";

import { handlers } from "@/lib/auth";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

export const { GET } = handlers;

/**
 * Connexion : une adresse IP n'a droit qu'à un nombre limité de tentatives.
 *
 * C'est le seul point du site où l'on peut essayer des mots de passe, et il
 * n'était pas compté. Un mot de passe de huit caractères ne tient pas devant
 * quelques milliers d'essais par heure ; il en tient trente.
 *
 * La borne vaut par adresse et non par compte : compter par compte laisserait
 * quelqu'un balayer une liste d'adresses e-mail avec le même mot de passe,
 * qui est l'attaque la plus rentable.
 *
 * Le GET n'est pas concerné : il sert les pages de session et de callback,
 * qui ne devinent rien.
 */
export async function POST(request: NextRequest) {
  const chemin = new URL(request.url).pathname;
  if (chemin.includes("/callback/")) {
    const verdict = rateLimit(`connexion:${clientIp(request)}`, 30, 60 * 60 * 1000);
    if (!verdict.ok) {
      return tooManyRequests(
        verdict,
        "Trop de tentatives de connexion depuis cette adresse. Réessayez plus tard."
      );
    }
  }
  return handlers.POST(request);
}
