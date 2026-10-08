import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { PinCodeView } from "@/components/views/PinCodeView";
import { metaPage } from "@/lib/metadonnees";
import { langue } from "@/lib/langue";
import { T_PINCODE } from "@/lib/textes/pincode";

export async function generateMetadata(): Promise<Metadata> {
  const t = T_PINCODE[await langue()];
  return metaPage(t.metaTitre, t.metaDescription, "/pincode");
}

export default function PinCodePage() {
  return (
    <SiteShell active="pincode">
      <PinCodeView />
    </SiteShell>
  );
}
