/**
 * Insère un bloc JSON-LD dans la page.
 *
 * `application/ld+json` n'est pas exécuté par le navigateur : c'est une
 * ressource de données, que le moteur lit et que la politique de sécurité de
 * contenu ne bloque pas. `dangerouslySetInnerHTML` est donc ici le moyen
 * normal, et non un contournement — React échapperait le JSON en entités HTML,
 * ce qui le rendrait illisible aux analyseurs.
 *
 * L'échappement des `<` est fait par `jsonLd()`, à la source.
 */
export function DonneesStructurees({ children }: { children: string }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: children }}
    />
  );
}
