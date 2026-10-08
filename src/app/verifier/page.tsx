import type { Metadata } from "next";
import { AuthShell } from "@/components/views/AuthShell";
import { VerifyPanel } from "@/components/views/VerifyPanel";
import { textesServeur } from "@/lib/langue";
import { T_ACCES } from "@/lib/textes/acces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await textesServeur(T_ACCES)).verifTitre };
}

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const t = await textesServeur(T_ACCES);

  return (
    <AuthShell title={t.verifTitre}>
      <VerifyPanel token={token ?? ""} />
    </AuthShell>
  );
}
