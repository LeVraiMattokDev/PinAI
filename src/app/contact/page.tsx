import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import {
  ContactView,
  type ContactContent,
} from "@/components/views/ContactView";
import { getDoc } from "@/lib/cms/content";

export const metadata: Metadata = { title: "Contact" };

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const content = await getDoc<ContactContent>("contact");

  return (
    <SiteShell>
      <ContactView content={content} />
    </SiteShell>
  );
}
