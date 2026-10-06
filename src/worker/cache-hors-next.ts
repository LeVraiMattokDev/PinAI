/**
 * Remplaçant de `next/cache` pour les processus qui tournent hors de Next.
 *
 * Le worker de PinBot réutilise la résolution des assistants et les réglages
 * du modèle, qui passent par `unstable_cache`. Hors d'une requête Next, cette
 * fonction lève « incrementalCache missing ». Ici, elle appelle simplement la
 * fonction : le worker lit la base à chaque tâche, ce qui est le comportement
 * voulu pour un processus long — il voit les réglages changés dans la console
 * sans redémarrer.
 *
 * Branché par `crochets.mjs`, jamais importé directement.
 */
export function unstable_cache<A extends unknown[], R>(fonction: (...args: A) => Promise<R>) {
  return fonction;
}

export function revalidateTag() {}
export function revalidatePath() {}
export function unstable_noStore() {}
