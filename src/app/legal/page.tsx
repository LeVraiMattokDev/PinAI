import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { LegalView } from "@/components/views/LegalView";

export const metadata: Metadata = { title: "Informations légales" };

export default async function LegalPage({
  searchParams,
}: {
  searchParams: Promise<{ doc?: string }>;
}) {
  const { doc } = await searchParams;
  return (
    <SiteShell>
      <LegalView initialDoc={doc ?? "privacy"} />
    </SiteShell>
  );
}
