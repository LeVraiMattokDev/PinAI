import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Work_Sans } from "next/font/google";
import { appUrl } from "@/lib/app-url";
import { getDoc } from "@/lib/cms/content";
import { DonneesStructurees } from "@/components/site/DonneesStructurees";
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
      </body>
    </html>
  );
}
