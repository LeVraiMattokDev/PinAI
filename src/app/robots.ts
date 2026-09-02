import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";

/**
 * Ce que les moteurs ont le droit de parcourir.
 *
 * Le site vitrine, oui : c'est là pour être trouvé. L'application, non — ses
 * pages demandent une session, un robot n'y verrait qu'un écran de connexion,
 * et rien n'a à en sortir dans un résultat de recherche.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/api/",
        "/admin",
        "/chat",
        "/parametres",
        // Écrans qui n'existent qu'au bout d'un lien reçu par e-mail.
        "/verifier",
        "/reinitialiser",
        "/mot-de-passe-oublie",
        "/desinscription",
        // La page qui sert à fabriquer la capture de l'accueil.
        "/apercu",
      ],
    },
    sitemap: `${appUrl()}/sitemap.xml`,
  };
}
