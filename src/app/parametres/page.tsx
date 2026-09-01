import type { Metadata } from "next";
import { ParametresView } from "@/components/views/ParametresView";

export const metadata: Metadata = { title: "Paramètres" };

export default function ParametresPage() {
  return <ParametresView />;
}
