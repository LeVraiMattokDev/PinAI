import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { PinCodeView } from "@/components/views/PinCodeView";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "PinCode",
  "Installez PinCode, connectez votre compte PinAI et faites avancer vos projets directement depuis le terminal.",
  "/pincode",
);

export default function PinCodePage() {
  return (
    <SiteShell active="pincode">
      <PinCodeView />
    </SiteShell>
  );
}
