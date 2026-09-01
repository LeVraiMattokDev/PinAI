import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Work_Sans } from "next/font/google";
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

export const metadata: Metadata = {
  title: {
    default: "PinAI — L'assistant qui se souvient de vous",
    template: "%s · PinAI",
  },
  description:
    "PinAI retient ce que vous lui dites d'une conversation à l'autre : vos préférences, votre métier, vos contraintes. Vous ne réexpliquez pas votre contexte à chaque fois.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body
        className={`${workSans.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
