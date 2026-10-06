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
      // La règle la plus longue l'emporte : la documentation de l'API reste
      // ouverte malgré le refus de "/console".
      allow: ["/", "/console/documentation"],
      disallow: [
        "/api/",
        "/admin",
        "/chat",
        "/parametres",
        "/pinbot",
        // La console demande une session, sauf sa documentation (voir allow).
        "/console",
        // `/teams` sans rien derrière est la page de présentation, qui a sa
        // place dans les résultats ; ce sont les espaces d'équipe qui n'en
        // ont pas.
        "/teams/",
        // L'écran de consentement OAuth n'a de sens qu'au bout d'une
        // redirection portant des paramètres.
        "/oauth/",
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
