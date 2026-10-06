import { c } from "@/lib/theme";

/**
 * Coloration syntaxique minimale, reprise de la maquette PinAI Chat.
 * Suffisante pour du JS/TS-like : commentaires, chaînes, mots-clés, nombres.
 */
const COLORS = {
  plain: c.ink,
  kw: "#E8957C",
  str: "#A3C485",
  num: "#D4A03F",
  com: "#7D7B76",
} as const;

export type Token = { t: string; c: string };

const RE =
  /(\/\/.*$)|("[^"]*"|'[^']*'|`[^`]*`)|\b(const|let|var|await|async|function|return|new|if|else|import|from|export)\b|\b(\d+(?:\.\d+)?)\b/g;

export function tokenize(lineText: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  let m: RegExpExecArray | null;

  RE.lastIndex = 0;
  while ((m = RE.exec(lineText))) {
    if (m.index > last) {
      out.push({ t: lineText.slice(last, m.index), c: COLORS.plain });
    }
    out.push({
      t: m[0],
      c: m[1]
        ? COLORS.com
        : m[2]
          ? COLORS.str
          : m[3]
            ? COLORS.kw
            : COLORS.num,
    });
    last = m.index + m[0].length;
  }
  if (last < lineText.length) {
    out.push({ t: lineText.slice(last), c: COLORS.plain });
  }
  return out.length ? out : [{ t: " ", c: COLORS.plain }];
}

export const highlight = (source: string) => source.split("\n").map(tokenize);
