import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import {
  ContactView,
  type ContactContent,
} from "@/components/views/ContactView";
import { getDoc } from "@/lib/cms/content";
import { metaPage } from "@/lib/metadonnees";
import { langue } from "@/lib/langue";
import { T_CONTACT } from "@/lib/textes/contact";

export async function generateMetadata(): Promise<Metadata> {
  const t = T_CONTACT[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/contact");
}

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const content = await getDoc<ContactContent>("contact", await langue());

  return (
    <SiteShell>
      <ContactView content={content} />
    </SiteShell>
  );
}
