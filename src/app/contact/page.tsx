import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import {
  ContactView,
  type ContactContent,
} from "@/components/views/ContactView";
import { getDoc } from "@/lib/cms/content";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "Contact",
  "Écrire à PinStudio : une question sur PinAI, un souci technique, une facture, ou l'exercice de vos droits sur vos données.",
  "/contact",
);

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const content = await getDoc<ContactContent>("contact");

  return (
    <SiteShell>
      <ContactView content={content} />
    </SiteShell>
  );
}
