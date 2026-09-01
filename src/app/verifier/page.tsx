import type { Metadata } from "next";
import { AuthShell } from "@/components/views/AuthShell";
import { VerifyPanel } from "@/components/views/VerifyPanel";

export const metadata: Metadata = { title: "Confirmation de l'adresse" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  return (
    <AuthShell title="Confirmation de l'adresse">
      <VerifyPanel token={token ?? ""} />
    </AuthShell>
  );
}
