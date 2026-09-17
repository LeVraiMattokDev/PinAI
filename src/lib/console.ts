import "server-only";

import { prisma } from "@/lib/prisma";
import { soldeDeCredits } from "@/lib/credits";
import { tarifePourLAPI } from "@/lib/credits-rules";

/**
 * Ce que la console développeur montre.
 *
 * Une règle traverse tout ce fichier : **aucun identifiant de modèle ne sort
 * d'ici**. `token_usage` enregistre le modèle du fournisseur, la console
 * affiche le nom de l'assistant. La correspondance se fait au dernier moment,
 * et un modèle qu'aucun assistant ne revendique plus devient « assistant
 * retiré » plutôt que de trahir un identifiant technique.
 */

/** Les sources facturées aux crédits. Le chat, lui, est couvert par le forfait. */
const SOURCES_API = ["API", "INTEGRATION"] as const;

export type AssistantDeLAPI = {
  /** Le nom public, celui qu'on passe dans `assistant_id`. */
  slug: string;
  nom: string;
  description: string | null;
  /** Micro-euros par million de jetons. */
  prixEntreeMicros: number;
  prixSortieMicros: number;
};

/**
 * Le catalogue facturable.
 *
 * Un assistant public dans le chat n'est pas pour autant proposé à l'API : il
 * faut qu'il porte ses deux prix. C'est ce qui permet d'ouvrir l'API modèle
 * par modèle, sans toucher au chat.
 */
export async function assistantsDeLAPI(): Promise<AssistantDeLAPI[]> {
  const personas = await prisma.persona.findMany({
    where: { isPublic: true },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    select: {
      slug: true,
      name: true,
      description: true,
      tagline: true,
      prixEntreeMicros: true,
      prixSortieMicros: true,
    },
  });
  return personas.filter(tarifePourLAPI).map((p) => ({
    slug: p.slug,
    nom: p.name,
    description: p.description ?? p.tagline,
    prixEntreeMicros: p.prixEntreeMicros,
    prixSortieMicros: p.prixSortieMicros,
  }));
}

export type UsageParAssistant = {
  nom: string;
  appels: number;
  jetonsEntree: number;
  jetonsSortie: number;
  /** Micro-euros facturés sur la période. */
  prixMicros: number;
};

/**
 * Ce que le compte a consommé par l'API, assistant par assistant.
 *
 * Trente jours glissants, et non le cycle du forfait : les crédits ne se
 * renouvellent pas, ils se dépensent. Une fenêtre fixe se compare d'un mois
 * sur l'autre, ce qu'une période anniversaire ne permet pas.
 */
export async function usageParAssistant(
  userId: string,
  jours = 30,
): Promise<UsageParAssistant[]> {
  const depuis = new Date(Date.now() - jours * 86_400_000);
  const [lignes, personas] = await Promise.all([
    prisma.tokenUsage.groupBy({
      by: ["model"],
      where: { userId, source: { in: [...SOURCES_API] }, createdAt: { gte: depuis } },
      _count: { _all: true },
      _sum: { promptTokens: true, completionTokens: true, prixMicros: true },
    }),
    prisma.persona.findMany({ select: { model: true, name: true } }),
  ]);

  // Plusieurs assistants peuvent partager un modèle : le premier nomme la
  // ligne, et c'est sans conséquence puisque le tarif, lui, est porté par
  // l'assistant choisi à l'appel.
  const nom = new Map<string, string>();
  for (const p of personas) if (!nom.has(p.model)) nom.set(p.model, p.name);

  return lignes
    .map((l) => ({
      nom: nom.get(l.model) ?? "Assistant retiré",
      appels: l._count._all,
      jetonsEntree: l._sum.promptTokens ?? 0,
      jetonsSortie: l._sum.completionTokens ?? 0,
      prixMicros: l._sum.prixMicros ?? 0,
    }))
    .sort((a, b) => b.prixMicros - a.prixMicros);
}

export type PointDeDepense = { jour: string; prixMicros: number };

/** La dépense API jour par jour, pour la courbe de la vue d'ensemble. */
export async function depenseParJour(
  userId: string,
  jours = 30,
): Promise<PointDeDepense[]> {
  const lignes = await prisma.$queryRaw<{ jour: Date; total: bigint }[]>`
    SELECT date_trunc('day', "createdAt") AS jour,
           coalesce(sum("prixMicros"), 0)  AS total
      FROM token_usage
     WHERE "userId" = ${userId}
       AND source IN ('API', 'INTEGRATION')
       AND "createdAt" >= now() - make_interval(days => ${jours})
     GROUP BY 1
     ORDER BY 1`;
  return lignes.map((l) => ({
    jour: l.jour.toISOString().slice(0, 10),
    prixMicros: Number(l.total),
  }));
}

export type EtatDeLaConsole = {
  soldeMicros: number;
  /** Dépensé sur trente jours glissants, en micro-euros. */
  depense30: number;
  appels30: number;
  assistants: UsageParAssistant[];
  jours: PointDeDepense[];
};

export async function etatDeLaConsole(userId: string): Promise<EtatDeLaConsole> {
  const [soldeMicros, assistants, jours] = await Promise.all([
    soldeDeCredits(userId),
    usageParAssistant(userId),
    depenseParJour(userId),
  ]);
  return {
    soldeMicros,
    depense30: assistants.reduce((somme, a) => somme + a.prixMicros, 0),
    appels30: assistants.reduce((somme, a) => somme + a.appels, 0),
    assistants,
    jours,
  };
}
