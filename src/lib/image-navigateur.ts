/**
 * Réduction d'une image dans le navigateur, avant l'envoi.
 *
 * Sans cela, une photo de téléphone part en plusieurs mégaoctets et finit
 * telle quelle en base. Le travail se fait ici plutôt que sur le serveur :
 * ce qui traverse le réseau est déjà petit, et la machine de l'association
 * n'a pas à redimensionner les photos de tout le monde.
 *
 * Ce module s'exécute dans le navigateur : pas de `server-only`, et rien de
 * Node — `createImageBitmap` et `canvas` n'existent que là.
 */

/** Côté le plus long après réduction : au-delà, le modèle n'y gagne rien. */
export const COTE_MAX = 1568;

export async function compresserImage(
  fichier: File,
  coteMax = COTE_MAX,
  qualite = 0.82,
): Promise<string> {
  const bitmap = await createImageBitmap(fichier);
  const facteur = Math.min(1, coteMax / Math.max(bitmap.width, bitmap.height));
  const largeur = Math.max(1, Math.round(bitmap.width * facteur));
  const hauteur = Math.max(1, Math.round(bitmap.height * facteur));

  const canvas = document.createElement("canvas");
  canvas.width = largeur;
  canvas.height = hauteur;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponible");
  ctx.drawImage(bitmap, 0, 0, largeur, hauteur);
  bitmap.close();

  // Le PNG conserve la transparence mais pèse lourd : on garde le JPEG sauf
  // pour les images qui en ont besoin.
  const type = fichier.type === "image/png" ? "image/png" : "image/jpeg";
  return canvas.toDataURL(type, qualite);
}
