export type AdminPlan = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  priceMonthlyCents: number;
  priceYearlyCents: number | null;
  currency: string;
  perLabel: string;
  perLabelYearly: string | null;
  tokenQuota: number;
  features: string[];
  badge: string | null;
  highlighted: boolean;
  isPublic: boolean;
  position: number;
  userCount: number;
};

export type AdminUser = {
  id: string;
  name: string | null;
  email: string;
  role: "USER" | "ADMIN";
  blocked: boolean;
  planId: string | null;
  planName: string | null;
  createdAt: string;
  conversationCount: number;
  memoryCount: number;
  /** Tokens consommés depuis le début du mois. Réservé à l'administration. */
  tokensUsed: number;
  /** Quota du forfait, ou quota de repli si le compte n'en a pas. 0 = illimité. */
  tokenQuota: number;
  quotaPercent: number;
};

/** Champs éditables d'un forfait, tels qu'attendus par l'API. */
export type PlanDraft = Omit<AdminPlan, "id" | "userCount">;

export const emptyPlan: PlanDraft = {
  slug: "",
  name: "",
  tagline: "",
  priceMonthlyCents: 0,
  priceYearlyCents: null,
  currency: "EUR",
  perLabel: "/ mois",
  perLabelYearly: null,
  tokenQuota: 0,
  features: [],
  badge: null,
  highlighted: false,
  isPublic: true,
  position: 0,
};
