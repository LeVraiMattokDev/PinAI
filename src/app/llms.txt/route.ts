import { appUrl } from "@/lib/app-url";
import { getDoc } from "@/lib/cms/content";
import { publishedDocumentation } from "@/lib/blog";

/**
 * `llms.txt` — le sommaire lisible par une machine.
 *
 * **À quoi il ne sert pas.** Pas au référencement génératif. Les robots des
 * moteurs — GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot, Google-Extended —
 * ne le lisent quasiment jamais : sur plus de 500 millions de visites de robots
 * IA observées en 90 jours, 408 ont visé ce fichier. Google a dit publiquement
 * qu'il ne le prenait pas en charge et n'en avait pas l'intention. Qui l'ajoute
 * en espérant des citations perd son temps.
 *
 * **À quoi il sert vraiment.** Aux assistants de code. Cursor, Copilot, Claude
 * Code vont chercher une documentation au moment où on leur parle d'une API :
 * ce fichier leur donne les bonnes adresses du premier coup, au lieu de les
 * faire parcourir un site entier. PinAI publie une API et une documentation —
 * c'est exactement ce cas-là, et c'est la seule raison de ce fichier.
 *
 * Il est donc construit à partir de la documentation réellement publiée, et se
 * met à jour tout seul quand un guide paraît.
 */

// Comme le plan du site : un guide publié depuis la console doit y entrer sans
// attendre une reconstruction.
export const dynamic = "force-dynamic";

export async function GET() {
  const base = appUrl();
  const [site, guides] = await Promise.all([
    getDoc<{ metaDescription: string }>("site"),
    publishedDocumentation(),
  ]);

  const lignes = [
    "# PinAI",
    "",
    `> ${site.metaDescription}`,
    "",
    "PinAI est un assistant de conversation à mémoire persistante, édité par",
    "PinStudio, association valaisanne. Les conversations ne servent jamais à",
    "entraîner un modèle. L'interface et la documentation sont en français.",
    "",
    "## Documentation",
    "",
    ...guides.map(
      (guide) =>
        `- [${guide.title}](${base}/documentation/${guide.slug}): ${guide.excerpt}`,
    ),
    "",
    "## API",
    "",
    `- [API développeurs](${base}/developpeurs): clés d'API, OAuth 2.1 avec PKCE, points d'entrée compatibles OpenAI.`,
    `- [Découverte OAuth](${base}/.well-known/oauth-authorization-server): métadonnées du serveur d'autorisation.`,
    "",
    "## Le produit",
    "",
    `- [Produit](${base}/produit): la mémoire, les pièces jointes, les assistants.`,
    `- [Assistants](${base}/assistants): les modèles proposés et leurs forfaits.`,
    `- [Tarifs](${base}/tarifs): forfaits, quotas et questions fréquentes.`,
    `- [PinCode](${base}/pincode): l'assistant de code en ligne de commande.`,
    `- [Équipes](${base}/teams): sièges, connaissances partagées, facturation.`,
    `- [Mises à jour](${base}/changelog): les livraisons, version après version.`,
    "",
    "## Optionnel",
    "",
    `- [Statut des services](${base}/statut): disponibilité en temps réel.`,
    `- [Mentions légales](${base}/legal): confidentialité, conditions, sous-traitants.`,
    "",
  ];

  return new Response(lignes.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      // Une heure : le fichier ne change qu'à la publication d'un guide, et
      // rien ici n'est propre à un visiteur.
      "Cache-Control": "public, max-age=3600",
    },
  });
}
