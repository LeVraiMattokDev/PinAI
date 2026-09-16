import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Newsreader, Work_Sans } from "next/font/google";
import { appUrl } from "@/lib/app-url";
import { getDoc } from "@/lib/cms/content";
import { DonneesStructurees } from "@/components/site/DonneesStructurees";
import { Mesure } from "@/components/site/Mesure";
import { jsonLd, organisation } from "@/lib/donnees-structurees";
import "./globals.css";

const workSans = Work_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-serif",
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
 * Elle reprend l'encre du site : sans elle, Android affiche une barre blanche
 * qui coupe l'écran en deux au-dessus du fond sable.
 */
export const viewport: Viewport = {
  themeColor: "#3A281E",
};

export async function generateMetadata(): Promise<Metadata> {
  const site = await getDoc<{ metaTitle: string; metaDescription: string }>(
    "site"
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
    appleWebApp: { capable: true, title: "PinAI", statusBarStyle: "default" },
    alternates: {
      canonical: "/",
      types: { "application/rss+xml": "/blog/rss.xml" },
    },
    openGraph: {
      type: "website",
      locale: "fr_CH",
      siteName: "PinAI",
      title: site.metaTitle,
      description: site.metaDescription,
      url: "/",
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
  const site = await getDoc<{ footerTagline: string }>("site");

  return (
    <html lang="fr">
      <body
        className={`${workSans.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
      >
        {/* Décrit l'éditeur une fois pour tout le site. Les autres blocs s'y
            rattachent par `@id`, ce qui évite de le répéter et dit aux moteurs
            que l'article, le logiciel et l'association sont la même entité. */}
        <DonneesStructurees>
          {jsonLd(organisation(site.footerTagline))}
        </DonneesStructurees>
        {children}
        {/* Le bandeau ne s'affiche qu'à défaut de choix, et le script de
            mesure n'est rendu que sur un « oui ». */}
        <Mesure />
      </body>
    </html>
  );
}
