import "server-only";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

/**
 * Garde des routes d'administration. Renvoie soit l'identifiant de
 * l'administrateur, soit la réponse d'erreur à retourner telle quelle.
 */
export async function requireAdmin(): Promise<
  { adminId: string; error?: never } | { adminId?: never; error: Response }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: Response.json({ error: "Non connecté." }, { status: 401 }) };
  }
  if (session.user.role !== "ADMIN") {
    return {
      error: Response.json(
        { error: "Réservé aux administrateurs." },
        { status: 403 }
      ),
    };
  }
  if (await doubleAuthManquante(session.user.id)) {
    return {
      error: Response.json(
        { error: "Activez la double authentification dans vos paramètres pour utiliser la console.", code: "2FA_REQUISE" },
        { status: 403 }
      ),
    };
  }
  return { adminId: session.user.id };
}

/**
 * Un administrateur qui se connecte par mot de passe doit avoir activé la
 * double authentification : son mot de passe seul ouvre tout le service.
 * Par Google, c'est la double authentification de Google qui protège.
 */
export async function doubleAuthManquante(userId: string): Promise<boolean> {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true, totpActif: true } });
  return Boolean(u?.passwordHash) && !u?.totpActif;
}

/** Empêche de retirer le dernier administrateur du système. */
export async function isLastAdmin(userId: string) {
  const admins = await prisma.user.count({ where: { role: "ADMIN" } });
  if (admins > 1) return false;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  return user?.role === "ADMIN";
}

export const planInputSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9-]+$/, "Le slug n'accepte que minuscules, chiffres et tirets."),
  name: z.string().trim().min(1).max(60),
  tagline: z.string().trim().max(200).nullable().optional(),
  /// Versions anglaises de l'accroche, des avantages et du badge.
  taglineEn: z.string().trim().max(200).nullable().optional(),
  featuresEn: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  badgeEn: z.string().trim().max(30).nullable().optional(),
  priceMonthlyCents: z.number().int().min(0).max(10_000_000),
  priceYearlyCents: z.number().int().min(0).max(10_000_000).nullable().optional(),
  currency: z.string().trim().length(3).default("EUR"),
  perLabel: z.string().trim().min(1).max(40).default("/ mois"),
  perLabelYearly: z.string().trim().max(40).nullable().optional(),
  // Plafond à 10 000 $ par mois : au-delà, c'est une faute de frappe.
  budgetMensuelCents: z.number().int().min(0).max(1_000_000).default(0),
  imageQuota: z.number().int().min(0).max(100_000).default(0),
  /// PinBot compris, et ses heures d'ordinateur par mois (0 = bot sans ordinateur).
  pinbotInclus: z.boolean().default(false),
  pinbotHeuresMois: z.number().int().min(0).max(744).default(0),
  /// Identifiants de prix Stripe. Sans eux, le forfait n'est pas achetable.
  stripePriceMonthly: z.string().trim().max(120).nullable().optional(),
  stripePriceYearly: z.string().trim().max(120).nullable().optional(),
  features: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  badge: z.string().trim().max(30).nullable().optional(),
  highlighted: z.boolean().default(false),
  isPublic: z.boolean().default(true),
  /// Forfait appliqué aux comptes qui n'en ont aucun.
  isFree: z.boolean().default(false),
  /// Le tarif étudiant s'applique-t-il à ce forfait ? Faux par défaut : un
  /// palier créé plus tard n'hérite pas de la remise sans qu'on le veuille.
  etudiantEligible: z.boolean().default(false),
  position: z.number().int().min(0).max(999).default(0),
  /// Assistant proposé d'emblée aux comptes de ce forfait. Vide : celui de
  /// l'installation.
  defaultPersonaId: z.string().trim().max(40).nullable().optional(),
  /// Offre sur mesure : l'équipe à qui le forfait est réservé.
  organizationId: z.string().trim().max(40).nullable().optional(),
});

export type PlanInput = z.infer<typeof planInputSchema>;

/**
 * L'assistant d'accueil désigné existe-t-il ?
 *
 * La console ne propose que des assistants réels, mais l'API est ouverte à
 * tout administrateur : sans ce contrôle, un identifiant fantaisiste ressort
 * en violation de clé étrangère, donc en 500 sans explication.
 */
export async function assistantIntrouvable(
  defaultPersonaId: string | null | undefined
) {
  if (!defaultPersonaId) return false;
  const persona = await prisma.persona.findUnique({
    where: { id: defaultPersonaId },
    select: { id: true },
  });
  return persona === null;
}
