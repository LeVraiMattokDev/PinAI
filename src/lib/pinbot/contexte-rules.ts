import type { ChatMessage, ContentPart } from "@/lib/llm";

/**
 * Ce que la conversation avec le modèle garde au fil d'une tâche.
 *
 * Une tâche de cinquante étapes empile des pages lues, des sorties de
 * terminal et des captures d'écran : renvoyées telles quelles à chaque tour,
 * elles feraient payer cent fois la même page et finiraient par dépasser la
 * fenêtre du modèle. On garde donc la dernière capture seulement, et on
 * raccourcit les plus vieux résultats d'outils. La structure, elle, ne bouge
 * jamais : un appel d'outil garde toujours sa réponse, sans quoi le
 * fournisseur refuse la requête.
 */

const RETIREE = "[capture précédente retirée pour alléger le contexte]";

function contientImage(contenu: ChatMessage["content"]): boolean {
  return Array.isArray(contenu) && contenu.some((p) => p.type === "image_url");
}

/** Ne laisse que la dernière capture d'écran ; les autres deviennent une mention. */
export function garderDerniereImage(messages: ChatMessage[]): ChatMessage[] {
  let derniere = -1;
  messages.forEach((m, i) => {
    if (contientImage(m.content)) derniere = i;
  });
  return messages.map((m, i) => {
    if (i === derniere || !contientImage(m.content)) return m;
    const parts = (m.content as ContentPart[]).map((p) =>
      p.type === "image_url" ? ({ type: "text", text: RETIREE } as ContentPart) : p
    );
    return { ...m, content: parts };
  });
}

/** Taille approximative d'un message, en caractères. */
function taille(m: ChatMessage): number {
  if (typeof m.content === "string") return m.content.length;
  if (Array.isArray(m.content)) {
    return m.content.reduce((t, p) => t + (p.type === "text" ? p.text.length : 1000), 0);
  }
  return 0;
}

/**
 * Raccourcit les résultats d'outils les plus anciens jusqu'à tenir dans
 * `max` caractères. Le prompt système, les messages de l'utilisateur et les
 * `garderRecents` derniers messages ne sont jamais touchés.
 */
export function compacter(
  messages: ChatMessage[],
  max = 120_000,
  garderRecents = 8,
  longueurCourte = 1_500
): ChatMessage[] {
  const resultat = garderDerniereImage(messages);
  let total = resultat.reduce((t, m) => t + taille(m), 0);
  const limiteRecents = resultat.length - garderRecents;
  for (let i = 0; i < limiteRecents && total > max; i++) {
    const m = resultat[i];
    if (m.role !== "tool" || typeof m.content !== "string" || m.content.length <= longueurCourte) continue;
    const court = `${m.content.slice(0, longueurCourte)}\n[… résultat raccourci, ${m.content.length - longueurCourte} caractères retirés]`;
    total -= m.content.length - court.length;
    resultat[i] = { ...m, content: court };
  }
  return resultat;
}
