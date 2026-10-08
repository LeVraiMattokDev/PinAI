import type { Metadata } from "next";
import { AuthShell } from "@/components/views/AuthShell";
import { ForgotForm } from "@/components/views/ForgotForm";
import { textesServeur } from "@/lib/langue";
import { T_ACCES } from "@/lib/textes/acces";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await textesServeur(T_ACCES)).oublieTitre };
}

export default async function ForgotPage() {
  const t = await textesServeur(T_ACCES);
  return (
    <AuthShell title={t.oublieTitre} intro={t.oublieIntro}>
      <ForgotForm />
    </AuthShell>
  );
}
