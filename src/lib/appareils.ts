import "server-only";

import { headers } from "next/headers";
import { journal } from "@/lib/journal";
import { prisma } from "@/lib/prisma";
import { etiquetteAppareil } from "@/lib/etiquette-appareil";

/**
 * Les appareils sur lesquels un compte est ouvert.
 *
 * Les sessions sont des jetons signés : le serveur n'en tient pas la liste,
 * et la maquette promettait pourtant « 3 sessions actives ». Cette table la
 * tient. Le jeton porte l'identifiant de la ligne ; fermer la ligne suffit à
 * refuser le jeton au prochain appel, sans attendre son expiration.
 */

/** Au-delà, on réécrit `lastSeenAt`. En deçà, une écriture par requête. */
const FRAICHEUR_MS = 10 * 60 * 1000;

/**
 * Ce que la requête en cours dit de l'appareil.
 *
 * `headers()` n'est lisible que dans un contexte de requête. Les rappels
 * d'Auth.js s'exécutent bien dans un — mais pas toujours le même, et jamais
 * quand un script appelle la même fonction hors requête. D'où le filet.
 */
async function signalement() {
  try {
    const h = await headers();
    const ua = h.get("user-agent") ?? "";
    // Même précaution que dans `clientIp` : seule la dernière entrée vient
    // de notre nginx. Prendre la première laisserait un attaquant choisir
    // l'adresse que la victime lit dans son alerte « nouvelle connexion ».
    const avance = h.get("x-forwarded-for");
    const relais = avance
      ? avance
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
      : [];
    const brute = relais.length ? relais[relais.length - 1] : h.get("x-real-ip");
    return {
      userAgent: ua.slice(0, 400),
      label: etiquetteAppareil(ua),
      ip: lisible(brute),
    };
  } catch {
    return { userAgent: "", label: "Appareil inconnu", ip: null };
  }
}

/**
 * Une adresse telle qu'on ose la montrer.
 *
 * Derriere un proxy, une adresse IPv4 arrive souvent deguisee en IPv6 :
 * « ::ffff:83.76.1.2 ». On rend la forme que son proprietaire reconnaitra,
 * et « ::1 » devient « cette machine » plutot qu'une enigme.
 */
function lisible(brute: string | null | undefined): string | null {
  if (!brute) return null;
  if (brute === "::1" || brute === "127.0.0.1") return "cette machine";
  const mappee = brute.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  return mappee ? mappee[1] : brute;
}

export type AppareilConnu = {
  id: string;
  label: string;
  ip: string | null;
  createdAt: Date;
  lastSeenAt: Date;
};

/**
 * Ouvre un appareil à la connexion, et renvoie son identifiant.
 *
 * Renvoie aussi de quoi décider s'il faut prévenir : un appareil dont on n'a
 * jamais vu l'étiquette, sur un compte qui en a déjà d'autres. Le tout
 * premier appareil ne déclenche rien — c'est l'inscription même.
 */
export async function ouvrirAppareil(userId: string): Promise<{
  id: string;
  nouveau: boolean;
  label: string;
  ip: string | null;
}> {
  const vu = await signalement();

  const connus = await prisma.device.findMany({
    where: { userId, revokedAt: null },
    select: { id: true, label: true },
  });

  // On reconnaît sur l'étiquette — navigateur et système — et non sur
  // l'adresse : celle d'une connexion mobile change à chaque déplacement, et
  // une alerte à chaque trajet de train est une alerte qu'on apprend à
  // ignorer. Un compte ouvert deux fois depuis le même navigateur ne rouvre
  // donc pas deux lignes.
  const existant = connus.find((d) => d.label === vu.label);

  if (existant) {
    await prisma.device.update({
      where: { id: existant.id },
      data: { lastSeenAt: new Date(), ip: vu.ip, userAgent: vu.userAgent },
    });
    return { id: existant.id, nouveau: false, label: vu.label, ip: vu.ip };
  }

  const cree = await prisma.device.create({
    data: {
      userId,
      label: vu.label,
      userAgent: vu.userAgent,
      ip: vu.ip,
    },
    select: { id: true },
  });

  return {
    id: cree.id,
    // Le premier appareil d'un compte n'a rien d'inquiétant : c'est celui de
    // l'inscription. On ne prévient qu'à partir du deuxième.
    nouveau: connus.length > 0,
    label: vu.label,
    ip: vu.ip,
  };
}

/**
 * L'appareil vaut-il encore ? Rafraîchit sa dernière visite au passage.
 *
 * Appelée à chaque lecture de session : l'écriture est donc espacée, sinon
 * chaque chargement de page ferait un UPDATE pour gagner deux secondes de
 * précision sur une date affichée en « il y a une heure ».
 */
export async function toucherAppareil(
  deviceId: string,
  lastSeenAt: Date,
  revokedAt: Date | null,
): Promise<boolean> {
  if (revokedAt) return false;

  if (Date.now() - lastSeenAt.getTime() > FRAICHEUR_MS) {
    await prisma.device
      .update({ where: { id: deviceId }, data: { lastSeenAt: new Date() } })
      .catch((erreur) => journal.avert("Appareil non rafraîchi", erreur));
  }
  return true;
}

/** Les appareils ouverts, le plus récemment vu en tête. */
export async function listerAppareils(userId: string): Promise<AppareilConnu[]> {
  return prisma.device.findMany({
    where: { userId, revokedAt: null },
    orderBy: { lastSeenAt: "desc" },
    select: {
      id: true,
      label: true,
      ip: true,
      createdAt: true,
      lastSeenAt: true,
    },
  });
}

/**
 * Ferme un appareil. `updateMany` et non `update` : la contrainte sur le
 * propriétaire est dans la requête, un identifiant deviné ne ferme donc pas
 * la session de quelqu'un d'autre.
 */
export async function fermerAppareil(userId: string, deviceId: string) {
  const res = await prisma.device.updateMany({
    where: { id: deviceId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return res.count > 0;
}

/** Ferme tout sauf celui d'où vient la demande. */
export async function fermerLesAutres(userId: string, garder: string | null) {
  const res = await prisma.device.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(garder ? { id: { not: garder } } : {}),
    },
    data: { revokedAt: new Date() },
  });
  return res.count;
}
