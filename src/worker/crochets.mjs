/**
 * Crochets de chargement du worker : `next/cache` y est remplacé par
 * `cache-hors-next.ts`, le seul module de Next que le code partagé appelle
 * et qui ne fonctionne pas hors du serveur Next.
 *
 * `registerHooks` plutôt que `register` : tsx charge le projet en CommonJS, et
 * seuls les crochets synchrones s'appliquent aussi à `require`.
 *
 *   node --conditions=react-server --import tsx --import ./src/worker/crochets.mjs …
 */
import { registerHooks } from "node:module";

const cible = new URL("./cache-hors-next.ts", import.meta.url).href;

registerHooks({
  resolve(specifier, context, suivant) {
    if (specifier === "next/cache") return { url: cible, shortCircuit: true };
    return suivant(specifier, context);
  },
});
