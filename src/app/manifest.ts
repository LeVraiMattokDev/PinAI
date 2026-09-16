import type { MetadataRoute } from "next";

/**
 * Ce que le téléphone retient quand on installe PinAI.
 *
 * Sans ce fichier, « Ajouter à l'écran d'accueil » fabriquait un raccourci
 * vers le site vitrine, avec la barre d'adresse et le favicon de 32 pixels.
 *
 * `start_url` pointe sur `/chat` et non sur `/` : quelqu'un qui pose
 * l'application sur son écran d'accueil veut écrire, pas relire la page de
 * présentation. Non connecté, `/chat` redirige vers la connexion, ce qui est
 * exactement le bon premier écran.
 *
 * Les textes sont écrits ici plutôt que tirés du CMS, comme `robots.ts` et
 * `sitemap.ts` : un nom d'application installée ne doit pas changer sous les
 * doigts de quelqu'un qui édite une page.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PinAI",
    short_name: "PinAI",
    description:
      "L'assistant de PinStudio : écrire, résumer, comprendre — en français, depuis la Suisse.",
    lang: "fr-CH",
    start_url: "/chat",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F0EEE2",
    theme_color: "#3A281E",
    categories: ["productivity", "utilities"],
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png" },
      // Android rogne l'icône pour l'accorder aux autres : la version
      // « maskable » garde le lapin dans la zone sûre centrale, sur fond
      // plein. Sans elle, le système ajoute lui-même un fond blanc et
      // découpe dans le dessin.
      {
        src: "/icone-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      { name: "Nouvelle conversation", url: "/chat" },
      { name: "Mes paramètres", url: "/parametres" },
    ],
  };
}
