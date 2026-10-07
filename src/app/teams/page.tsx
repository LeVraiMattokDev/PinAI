import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { SiteShell } from "@/components/site/SiteShell";
import { TeamsView } from "@/components/views/TeamsView";
import { formatPrice } from "@/lib/format";
import { listUserOrganizations } from "@/lib/organizations";
import { prisma } from "@/lib/prisma";
import { metaPage } from "@/lib/metadonnees";

export const metadata: Metadata = metaPage(
  "Teams",
  "PinAI pour les équipes : un espace partagé, une base de connaissances commune et des sièges gérés depuis un seul compte. Hébergé en Valais.",
  "/teams",
);
export const dynamic = "force-dynamic";
export default async function TeamsPage() {
  const session = await auth();
  const [plans, organizations] = await Promise.all([
    prisma.plan.findMany({ where: { isPublic: true, organizationId: null, priceMonthlyCents: { gt: 0 }, stripePriceMonthly: { not: null } }, orderBy: [{ position: "asc" }, { createdAt: "asc" }], select: { id: true, name: true, priceMonthlyCents: true, currency: true, stripePriceMonthly: true } }),
    session?.user?.id ? listUserOrganizations(session.user.id) : Promise.resolve([]),
  ]);
  return <SiteShell active="teams"><TeamsView authenticated={Boolean(session?.user?.id)} organizations={organizations} plans={plans.map((plan) => ({ ...plan, price: formatPrice(plan.priceMonthlyCents, plan.currency), purchasable: Boolean(plan.stripePriceMonthly) }))} /></SiteShell>;
}
