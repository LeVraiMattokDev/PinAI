import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { betterPlan, echeancePassee } from "@/lib/entitlement-rules";
import { organizationSeatGrantsAccess } from "@/lib/organization-billing-rules";
export { betterPlan } from "@/lib/entitlement-rules";

/**
 * Résolution unique des droits d'un compte.
 *
 * Un abonnement personnel et un siège ne modifient jamais `User.planId` : ce
 * champ continue de représenter le contrat personnel. Tous les consommateurs
 * (chat, API, images, futur PinCode) appellent donc ce module plutôt que de
 * lire le champ directement.
 */
export type UserEntitlement = {
  planId: string | null;
  plan: {
    id: string;
    name: string;
    budgetMensuelCents: number;
    imageQuota: number;
    priceMonthlyCents: number;
    pinbotInclus: boolean;
    pinbotHeuresMois: number;
  } | null;
  source: "personal" | "organization" | "none";
  organizationId: string | null;
  organizationName: string | null;
};

const entitlementSelect = {
  id: true,
  planJusqua: true,
  plan: {
    select: { id: true, name: true, budgetMensuelCents: true, imageQuota: true, priceMonthlyCents: true, pinbotInclus: true, pinbotHeuresMois: true },
  },
  organizationMemberships: { select: { organizationId: true } },
  assignedOrganizationSeats: {
    select: {
      organizationId: true,
      billingSource: true,
      plan: { select: { id: true, name: true, budgetMensuelCents: true, imageQuota: true, priceMonthlyCents: true, pinbotInclus: true, pinbotHeuresMois: true } },
      organization: { select: { name: true, billing: { select: { status: true } } } },
    },
  },
} satisfies Prisma.UserSelect;

type EntitlementAccount = Prisma.UserGetPayload<{ select: typeof entitlementSelect }>;

const noEntitlement = (): UserEntitlement => ({
  planId: null,
  plan: null,
  source: "none",
  organizationId: null,
  organizationName: null,
});

function entitlementFromAccount(user: EntitlementAccount): UserEntitlement {

  const memberships = new Set(user.organizationMemberships.map((m) => m.organizationId));
  let selected = user.plan;
  let selectedSource: UserEntitlement["source"] = user.plan ? "personal" : "none";
  let selectedOrganizationId: string | null = null;
  let selectedOrganizationName: string | null = null;

  for (const seat of user.assignedOrganizationSeats) {
    // Défense en profondeur : une affectation orpheline ou une organisation
    // non réglée ne procure aucun droit, même si une route avait un bug.
    if (!memberships.has(seat.organizationId)) continue;
    const billingStatus = seat.organization.billing?.status;
    if (!organizationSeatGrantsAccess(seat.billingSource, billingStatus)) continue;
    const choice = betterPlan(selected, seat.plan);
    if (choice === seat.plan) {
      selected = seat.plan;
      selectedSource = "organization";
      selectedOrganizationId = seat.organizationId;
      selectedOrganizationName = seat.organization.name;
    }
  }

  return {
    planId: selected?.id ?? null,
    plan: selected,
    source: selectedSource,
    organizationId: selectedOrganizationId,
    organizationName: selectedOrganizationName,
  };
}

/**
 * Variante groupée pour les écrans d'administration. Elle applique exactement
 * les mêmes règles que le chat, sans lancer une requête Prisma par ligne.
 */
/**
 * Les forfaits attribués à la main dont l'échéance est passée retombent
 * sur le forfait gratuit, au moment où on les lit : pas de tâche planifiée
 * à faire tourner, et un compte inactif n'a besoin de rien tant qu'il ne
 * revient pas. Rend vrai s'il a fallu écrire, pour relire ensuite.
 */
async function appliquerEcheances(users: { id: string; planJusqua: Date | null }[]): Promise<boolean> {
  const maintenant = new Date();
  const echus = users.filter((u) => echeancePassee(u.planJusqua, maintenant)).map((u) => u.id);
  if (echus.length === 0) return false;
  const gratuit = await prisma.plan.findFirst({ where: { isFree: true }, orderBy: { position: "asc" }, select: { id: true } });
  await prisma.user.updateMany({
    where: { id: { in: echus }, planJusqua: { lte: maintenant } },
    data: { planId: gratuit?.id ?? null, planJusqua: null },
  });
  return true;
}

export async function resolveUserEntitlements(userIds: string[]) {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map<string, UserEntitlement>();

  const lire = () => prisma.user.findMany({ where: { id: { in: ids } }, select: entitlementSelect });
  let users = await lire();
  if (await appliquerEcheances(users)) users = await lire();
  return new Map(users.map((user) => [user.id, entitlementFromAccount(user)]));
}

export async function resolveUserEntitlement(userId: string): Promise<UserEntitlement> {
  const lire = () => prisma.user.findUnique({ where: { id: userId }, select: entitlementSelect });
  let user = await lire();
  if (user && (await appliquerEcheances([user]))) user = await lire();
  return user ? entitlementFromAccount(user) : noEntitlement();
}
