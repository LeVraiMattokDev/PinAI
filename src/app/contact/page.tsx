import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { ContactView } from "@/components/views/ContactView";

export const metadata: Metadata = { title: "Contact" };

export default function ContactPage() {
  return (
    <SiteShell>
      <ContactView />
    </SiteShell>
  );
}
