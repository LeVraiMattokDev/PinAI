const CHUNK_SIZE = 1_200;
const CHUNK_OVERLAP = 180;

export function splitKnowledgeText(text: string) {
  const normalized = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < normalized.length) {
    let end = Math.min(normalized.length, cursor + CHUNK_SIZE);
    if (end < normalized.length) {
      const boundary = normalized.lastIndexOf("\n", end);
      if (boundary > cursor + Math.floor(CHUNK_SIZE * 0.55)) end = boundary;
    }
    const part = normalized.slice(cursor, end).trim();
    if (part) chunks.push(part);
    if (end >= normalized.length) break;
    cursor = Math.max(end - CHUNK_OVERLAP, cursor + 1);
  }
  return chunks;
}

/**
 * Mots qui n'apprennent rien sur le sujet d'une question. Sans eux, « tu
 * gères pas mal » tirait cinq passages des statuts de l'association : chacun
 * contient « pas ».
 */
const MOTS_VIDES = new Set(
  ("les des une que qui quoi est sont pas plus mais avec dans sur sous pour par " +
    "aux ces ses mes tes nos vos leur leurs elle elles ils nous vous toi moi lui " +
    "tu je il on ne ni ou où et en au du de la le un mon ton son ma ta sa " +
    "cette cet ce ça cela ceci comme tout tous toute toutes bien très trop peu " +
    "fait faire peux peut veux veut dois doit être avoir ai as avez ont été " +
    "aussi encore alors donc car quand comment pourquoi combien quel quelle " +
    "quels quelles oui non merci salut bonjour coucou stp svp mal bon bonne " +
    "the and for you are with this that what").split(" "),
);

export function termesDeRecherche(texte: string): string[] {
  const mots = texte.toLocaleLowerCase("fr").match(/[\p{L}\p{N}][\p{L}\p{N}_-]{2,}/gu) ?? [];
  return [...new Set(mots)].filter((m) => !MOTS_VIDES.has(m));
}

/**
 * Les passages qui répondent vraiment à la question : mots entiers, et au
 * moins deux termes en commun dès que la question en porte trois. Un seul
 * mot partagé avec un long document, c'est le hasard.
 */
export function choisirPassages<T extends { content: string }>(question: string, passages: T[], max: number) {
  const termes = termesDeRecherche(question);
  if (!termes.length) return [];
  const seuil = termes.length >= 3 ? 2 : 1;
  return passages
    .map((passage) => {
      const mots = new Set(passage.content.toLocaleLowerCase("fr").match(/[\p{L}\p{N}][\p{L}\p{N}_-]*/gu) ?? []);
      return { passage, score: termes.reduce((s, t) => s + (mots.has(t) ? 1 : 0), 0) };
    })
    .filter(({ score }) => score >= seuil)
    .sort((a, b) => b.score - a.score)
    .slice(0, max);
}

/** Un document cité une fois par page, pas une fois par passage. */
export function sourcesUniques<T extends { documentId: string; page: number | null }>(sources: T[]): T[] {
  const vues = new Set<string>();
  return sources.filter((s) => {
    const cle = `${s.documentId}:${s.page ?? ""}`;
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
}
