import type { Metadata } from "next";
import { ConnexionView } from "@/components/views/ConnexionView";

export const metadata: Metadata = { title: "Connexion" };

export default async function ConnexionPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const { mode } = await searchParams;
  return <ConnexionView startSignup={mode === "signup"} />;
}
