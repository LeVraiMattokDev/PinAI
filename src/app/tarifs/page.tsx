import type { Metadata } from "next";
import { SiteShell } from "@/components/site/SiteShell";
import { formatPrice } from "@/lib/format";
import { getDoc } from "@/lib/cms/content";
import { prisma } from "@/lib/prisma";
import {
  TarifsView,
  type TarifsContent,
} from "@/components/views/TarifsView";

export const metadata: Metadata = { title: "Tarifs" };

// Les forfaits sont administrables : la page ne peut pas être figée au build.
export const dynamic = "force-dynamic";

export default async function TarifsPage() {
  const content = await getDoc<TarifsContent>("tarifs");
  const plans = await prisma.plan.findMany({
    where: { isPublic: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });

  return (
    <SiteShell active="tarifs">
      <TarifsView
        content={content}
        plans={plans.map((p) => ({
          id: p.id,
          slug: p.slug,
          name: p.name,
          tagline: p.tagline,
          priceMonthly: formatPrice(p.priceMonthlyCents, p.currency),
          priceYearly:
            p.priceYearlyCents === null
              ? null
              : formatPrice(p.priceYearlyCents, p.currency),
          perLabel: p.perLabel,
          perLabelYearly: p.perLabelYearly,
          features: p.features,
          badge: p.badge,
          highlighted: p.highlighted,
        }))}
      />
    </SiteShell>
  );
}
