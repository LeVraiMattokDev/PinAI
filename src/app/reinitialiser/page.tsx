import type { Metadata } from "next";
import { AuthShell } from "@/components/views/AuthShell";
import { ResetForm } from "@/components/views/ResetForm";
import { textesServeur } from "@/lib/langue";
import { T_ACCES } from "@/lib/textes/acces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await textesServeur(T_ACCES)).resetTitre };
}

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const t = await textesServeur(T_ACCES);

  return (
    <AuthShell title={t.resetTitre} intro={t.resetIntro}>
      <ResetForm token={token ?? ""} />
    </AuthShell>
  );
}
