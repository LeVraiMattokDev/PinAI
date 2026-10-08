import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import {
  LegalView,
  type LegalContent,
} from "@/components/views/LegalView";
import { getDoc } from "@/lib/cms/content";
import { metaPage } from "@/lib/metadonnees";
import { langue } from "@/lib/langue";
import { T_LEGAL } from "@/lib/textes/legal";

export async function generateMetadata(): Promise<Metadata> {
  const t = T_LEGAL[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/legal");
}

export const dynamic = "force-dynamic";

export default async function LegalPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string }>;
}) {
  const { doc } = await searchParams;
  const content = await getDoc<LegalContent>("legal", await langue());

  return (
    <SiteShell>
      <LegalView docs={content.docs} initialDoc={doc ?? "privacy"} />
    </SiteShell>
  );
}
