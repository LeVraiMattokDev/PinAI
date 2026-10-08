import type { Metadata, Viewport } from "next";
import { Fraunces, JetBrains_Mono, SN_Pro } from "next/font/google";
import { appUrl } from "@/lib/app-url";
import { IMAGE_APERCU, OG_COMMUN } from "@/lib/metadonnees";
import { getDoc } from "@/lib/cms/content";
import { langue } from "@/lib/langue";
import { LangueProvider } from "@/components/ui/Langue";
import { DonneesStructurees } from "@/components/site/DonneesStructurees";
import { Mesure } from "@/components/site/Mesure";
import { jsonLd, organisation } from "@/lib/donnees-structurees";
import "./globals.css";

const snPro = SN_Pro({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-sans",
  display: "swap",
});

// Variable : toutes les graisses et la taille optique dans un seul fichier.
// L'axe SOFT arrondit les empattements, plus chaleureux à l'écran.
const fraunces = Fraunces({
  subsets: ["latin"],
  style: ["normal", "italic"],
  axes: ["opsz", "SOFT"],
  variable: "--font-affiche",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

/**
 * La couleur de la barre système une fois l'application installée.
 *
 * Elle reprend le fond du site : sans elle, Android affiche une barre blanche
 * qui coupe l’écran en deux au-dessus du fond graphite.
 */
export const viewport: Viewport = {
  themeColor: "#131312",
  colorScheme: "dark",
};

export async function generateMetadata(): Promise<Metadata> {
  const site = await getDoc<{ metaTitle: string; metaDescription: string }>(
    "site",
    await langue()
  );
  return {
    // Sans `metadataBase`, les adresses relatives des pages filles ne
    // deviennent jamais absolues, et une image d'aperçu en chemin relatif
    // n'est lue par aucun réseau social.
    metadataBase: new URL(appUrl()),
    title: { default: site.metaTitle, template: "%s · PinAI" },
    description: site.metaDescription,
    applicationName: "PinAI",
    // iOS ne lit pas `display: standalone` du manifeste : c'est cette balise
    // qui décide qu'une PinAI posée sur l'écran d'accueil s'ouvre sans barre
    // d'adresse Safari.
    appleWebApp: { capable: true, title: "PinAI", statusBarStyle: "black" },
    // Ni adresse canonique ni `og:url` ici : toute page qui ne déclarait pas
    // les siennes en héritait, et `/teams` ou `/connexion` se disaient alors
    // copies de l'accueil. Chaque page déclare sa propre adresse.
    alternates: {
      types: { "application/rss+xml": "/blog/rss.xml" },
    },
    openGraph: {
      type: "website",
      ...OG_COMMUN,
      title: site.metaTitle,
      description: site.metaDescription,
      images: [IMAGE_APERCU],
    },
    // L'image d'aperçu vient de `opengraph-image.tsx` ; il ne reste qu'à
    // demander le grand format, sinon elle s'affiche en vignette.
    twitter: { card: "summary_large_image" },
    /**
     * Propriété « https://ai.pinstudio.ch » de la Search Console.
     *
     * Ce jeton n'est pas un secret : Google le lit dans le HTML de la page
     * d'accueil, donc n'importe qui peut l'y voir. Il est écrit ici plutôt que
     * dans une variable d'environnement parce qu'il ne doit jamais disparaître
     * — Google revérifie régulièrement, et une balise absente retire la
     * propriété, avec elle l'accès aux rapports d'indexation. Une variable
     * oubliée lors d'une réinstallation produirait exactement cette panne,
     * sans rien dire.
     */
    verification: { google: "EV4-c76NGvCHsWM2SwPXQGS1WvGq0ffmwz7s55y5xDA" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const lg = await langue();
  const site = await getDoc<{ footerTagline: string }>("site", lg);

  return (
    <html lang={lg}>
      <body
        className={`${snPro.variable} ${fraunces.variable} ${jetbrainsMono.variable}`}
      >
        {/* Décrit l'éditeur une fois pour tout le site. Les autres blocs s'y
            rattachent par `@id`, ce qui évite de le répéter et dit aux moteurs
            que l'article, le logiciel et l'association sont la même entité. */}
        <DonneesStructurees>
          {jsonLd(organisation(site.footerTagline))}
        </DonneesStructurees>
        <LangueProvider langue={lg}>
          {children}
          {/* Le bandeau ne s'affiche qu'à défaut de choix, et le script de
              mesure n'est rendu que sur un « oui ». */}
          <Mesure />
        </LangueProvider>
      </body>
    </html>
  );
}
