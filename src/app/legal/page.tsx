import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import {
  LegalView,
  type LegalContent,
} from "@/components/views/LegalView";
import { getDoc } from "@/lib/cms/content";

export const metadata: Metadata = { title: "Informations légales" };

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
