import type { Metadata } from "next";
import { ChatView } from "@/components/views/ChatView";

/**
 * Écran de conversation rempli d'un échange fictif.
 *
 * Sert de source à la capture affichée sur la page d'accueil : c'est la vraie
 * interface, avec les vrais composants, pas un dessin qui lui ressemble. Une
 * refonte du chat se voit donc immédiatement sur l'accueil, à condition de
 * relancer `npm run apercu`.
 *
 * Hors de l'index : la page n'a pas vocation à être trouvée par un moteur.
 */
export const metadata: Metadata = {
  title: "Aperçu",
  robots: { index: false, follow: false },
};

const REPONSE = `Le beige et la terracotta portent déjà la chaleur : la troisième couleur doit trancher, pas s'ajouter au dégradé.

**Vert olive grisé** (#6B7A52). C'est le complémentaire naturel de la terracotta, il reste sourd et ne vole pas la vedette à la devanture. Sur une étiquette kraft, il tient très bien.

Deux réserves, vu que vos étiquettes sont petites :

- en dessous de 8 pt, l'olive vire au brun sous un éclairage chaud — passez à #5A6B41 pour le texte ;
- gardez le beige en fond d'étiquette plutôt qu'en aplat, sinon vous perdez le contraste avec la vitrine.
`;

const SUITE = `Oui, l'olive passe à l'impression thermique, mais pas telle quelle.

Les imprimantes thermiques directes ne font pas de couleur : il vous faut du transfert thermique avec un ruban de couleur, ou des étiquettes pré-imprimées. La seconde option revient moins cher dès 500 pièces, et la teinte est bien plus fidèle qu'un ruban.`;

export default function ApercuPage() {
  return (
    <ChatView
      user={{ name: "Léa Ruffieux", email: "lea@exemple.ch" }}
      conversations={[
        { id: "1", title: "Palette pour la boutique", date: "Aujourd'hui · 14:32" },
        { id: "2", title: "Relire mon offre de mandat", date: "Hier" },
        { id: "3", title: "Éclairage de la vitrine", date: "Hier" },
        { id: "4", title: "Résumé de la séance de comité", date: "9 mars" },
        { id: "5", title: "Fournisseurs de chêne en Suisse", date: "6 mars" },
      ]}
      activeId="1"
      activeTitle="Palette pour la boutique"
      activeDate="Aujourd'hui · 14:32"
      messages={[
        {
          id: "m1",
          role: "USER",
          content:
            "J'ai repris la devanture de la boutique en beige et terracotta. Tu me proposes une troisième couleur pour les étiquettes ?",
          images: [],
          reasoning: null,
          deepThink: false,
        },
        {
          id: "m2",
          role: "ASSISTANT",
          content: REPONSE,
          images: [],
          reasoning: null,
          deepThink: false,
        },
        {
          id: "m3",
          role: "USER",
          content: "L'olive passe à l'impression thermique ?",
          images: [],
          reasoning: null,
          deepThink: false,
        },
        {
          id: "m4",
          role: "ASSISTANT",
          content: SUITE,
          images: [],
          reasoning: null,
          deepThink: false,
        },
      ]}
      memories={[
        {
          id: "s1",
          content: "Architecte d'intérieur à Fribourg, travaille seule.",
          source: "AI",
          meta: "Retenu le 4 mars",
        },
        {
          id: "s2",
          content:
            "Aménage surtout des commerces de proximité : boutiques, cafés, cabinets.",
          source: "AI",
          meta: "Retenu le 6 mars",
        },
        {
          id: "s3",
          content: "Préfère les réponses courtes, sans préambule.",
          source: "USER",
          meta: "Ajouté par vous",
        },
      ]}
      memoryEnabled
      quota={{
        percent: 34,
        unlimited: false,
        exceeded: false,
        planName: "Atelier",
        renewal: "1er avril",
      }}
      isAdmin={false}
      personas={[
        {
          id: "p1",
          name: "PinAI",
          tagline: "L'assistant complet",
          supportsReasoning: true,
        },
      ]}
      activePersonaId="p1"
    />
  );
}
