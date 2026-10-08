import type {
  IncidentSeverity,
  IncidentStatus,
  ServiceState,
} from "@/lib/status";

export type AdminPlan = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  taglineEn: string | null;
  featuresEn: string[];
  badgeEn: string | null;
  priceMonthlyCents: number;
  priceYearlyCents: number | null;
  currency: string;
  perLabel: string;
  perLabelYearly: string | null;
  budgetMensuelCents: number;
  imageQuota: number;
  /** PinBot compris dans ce forfait. */
  pinbotInclus: boolean;
  /** Heures d'ordinateur de PinBot par mois. 0 = bot sans ordinateur. */
  pinbotHeuresMois: number;
  stripePriceMonthly: string | null;
  stripePriceYearly: string | null;
  features: string[];
  badge: string | null;
  highlighted: boolean;
  isPublic: boolean;
  isFree: boolean;
  /** Le tarif étudiant s'applique-t-il à ce forfait ? */
  etudiantEligible: boolean;
  position: number;
  /** Assistant proposé d'emblée aux comptes de ce forfait. */
  defaultPersonaId: string | null;
  /** Offre sur mesure : l'équipe à qui ce forfait est réservé. */
  organizationId: string | null;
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
  /** Origine du forfait réellement appliqué au compte. */
  entitlementSource: "personal" | "organization" | "none";
  entitlementOrganizationId: string | null;
  entitlementOrganizationName: string | null;
  createdAt: string;
  conversationCount: number;
  memoryCount: number;
  /** Dépensé dans le cycle en cours, en micro-dollars. Réservé à l'administration. */
  coutUtiliseMicros: number;
  /** Budget du cycle, en micro-dollars, repli compris. 0 = illimité. */
  budgetCycleMicros: number;
  /** Crédits API prépayés, en micro-euros. Sans rapport avec le forfait. */
  creditsMicros: number;
  quotaPercent: number;
  /** Images générées dans le cycle courant, corrections administratives incluses. */
  imagesUsed: number;
  /** Images encore comprises dans le forfait. */
  imagesRemaining: number;
  /** Images incluses dans le cycle. 0 = aucune génération incluse. */
  imageQuota: number;
};

/** Champs éditables d'un forfait, tels qu'attendus par l'API. */
export type PlanDraft = Omit<AdminPlan, "id" | "userCount">;

export const emptyPlan: PlanDraft = {
  slug: "",
  name: "",
  tagline: "",
  taglineEn: null,
  featuresEn: [],
  badgeEn: null,
  priceMonthlyCents: 0,
  priceYearlyCents: null,
  currency: "EUR",
  perLabel: "/ mois",
  perLabelYearly: null,
  budgetMensuelCents: 0,
  imageQuota: 0,
  pinbotInclus: false,
  pinbotHeuresMois: 0,
  stripePriceMonthly: null,
  stripePriceYearly: null,
  features: [],
  badge: null,
  highlighted: false,
  isPublic: true,
  isFree: false,
  etudiantEligible: false,
  position: 0,
  defaultPersonaId: null,
  organizationId: null,
};

export type AdminService = {
  id: string;
  slug: string;
  name: string;
  state: ServiceState;
  uptime: string | null;
  position: number;
};

export type AdminIncidentUpdate = {
  id: string;
  body: string;
  postedAt: string;
};

export type AdminIncident = {
  id: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  isPublic: boolean;
  startedAt: string;
  resolvedAt: string | null;
  updates: AdminIncidentUpdate[];
};
