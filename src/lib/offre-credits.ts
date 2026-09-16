import "server-only";

import { getDoc } from "@/lib/cms/content";
import { crediterCredits } from "@/lib/credits";
import { montantOffert } from "@/lib/credits-rules";
import { prisma } from "@/lib/prisma";

/**
 * L'offre de bienvenue de la console.
 *
 * Réglée dans le document « Console API », comme la remise étudiante l'est
 * dans « Page Tarifs » : une seule source, lue par la fenêtre qui l'annonce et
 * par la route qui l'accorde — sans quoi l'une pourrait promettre dix centimes
 * pendant que l'autre en crédite cinq.
 */

type DocConsole = {
  offreActive?: boolean;
  offreMontant?: string;
  offreTitre?: string;
  offreTexte?: string;
  offreBouton?: string;
};

export type OffreDeCredits = {
  /** Faux : ni fenêtre, ni réclamation possible. */
  active: boolean;
  /** Micro-euros offerts. Zéro désactive, quel que soit l'interrupteur. */
  micros: number;
  titre: string;
  texte: string;
  bouton: string;
};

/**
 * La référence du mouvement, et donc la clé d'unicité.
 *
 * Fixe et non datée : c'est elle qui fait qu'un compte ne peut réclamer
 * qu'une fois. Changer le montant dans la console ne rouvre pas l'offre à
 * quelqu'un qui l'a déjà prise — ce serait une façon discrète de distribuer
 * des crédits en boucle.
 */
export const REFERENCE_OFFRE = "offre-bienvenue";

export async function offreDeCredits(): Promise<OffreDeCredits> {
  const d = await getDoc<DocConsole>("console");

  const micros = montantOffert(d.offreMontant);

  return {
    active: Boolean(d.offreActive) && micros > 0,
    micros,
    titre: d.offreTitre?.trim() || "Vos premiers crédits sont offerts",
    texte: d.offreTexte?.trim() || "",
    bouton: d.offreBouton?.trim() || "Récupérer mes crédits",
  };
}

/** Ce compte a-t-il déjà pris l'offre ? */
export async function offreDejaPrise(userId: string): Promise<boolean> {
  const compte = await prisma.creditAccount.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!compte) return false;
  const deja = await prisma.creditEntry.findFirst({
    where: { accountId: compte.id, kind: "CADEAU", reference: REFERENCE_OFFRE },
    select: { id: true },
  });
  return deja !== null;
}

/**
 * Accorde l'offre, une fois.
 *
 * La garantie ne vient pas de la vérification ci-dessus mais de la contrainte
 * d'unicité en base : deux onglets qui cliquent en même temps passent tous
 * deux le `offreDejaPrise`, et c'est `crediterCredits` qui n'en retient qu'un.
 */
export async function accorderOffre(userId: string): Promise<boolean> {
  const offre = await offreDeCredits();
  if (!offre.active) return false;
  return crediterCredits(
    userId,
    offre.micros,
    "CADEAU",
    "Crédits de bienvenue",
    REFERENCE_OFFRE,
  );
}
