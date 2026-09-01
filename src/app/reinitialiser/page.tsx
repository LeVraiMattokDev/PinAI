import type { Metadata } from "next";
import { AuthShell } from "@/components/views/AuthShell";
import { ResetForm } from "@/components/views/ResetForm";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <AuthShell
      title="Nouveau mot de passe"
      intro="Choisissez un mot de passe. Ce lien ne fonctionne qu'une fois."
    >
      <ResetForm token={token ?? ""} />
    </AuthShell>
  );
}
