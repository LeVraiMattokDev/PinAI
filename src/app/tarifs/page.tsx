import type { Metadata } from "next";
import { TarifsView } from "@/components/views/TarifsView";

export const metadata: Metadata = { title: "Tarifs" };

export default function TarifsPage() {
  return <TarifsView />;
}
