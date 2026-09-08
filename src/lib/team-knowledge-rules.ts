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
