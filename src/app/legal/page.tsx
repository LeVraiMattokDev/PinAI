import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import {
  LegalView,
  type LegalContent,
} from "@/components/views/LegalView";
import { getDoc } from "@/lib/cms/content";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "Informations légales",
  "Mentions légales, conditions d'utilisation et politique de confidentialité de PinAI, édité par l'association PinStudio.",
  "/legal",
);

export const dynamic = "force-dynamic";

export default async function LegalPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string }>;
}) {
  const { doc } = await searchParams;
  const content = await getDoc<LegalContent>("legal");

  return (
    <SiteShell>
      <LegalView docs={content.docs} initialDoc={doc ?? "privacy"} />
    </SiteShell>
  );
}
