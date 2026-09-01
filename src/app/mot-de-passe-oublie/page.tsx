import type { Metadata } from "next";
import { AuthShell } from "@/components/views/AuthShell";
import { ForgotForm } from "@/components/views/ForgotForm";

export const metadata: Metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <AuthShell
      title="Mot de passe oublié"
      intro="Indiquez votre adresse : nous vous enverrons un lien pour en choisir un nouveau."
    >
      <ForgotForm />
    </AuthShell>
  );
}
