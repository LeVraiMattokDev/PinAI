import "server-only";

import type { OutilDeclare } from "@/lib/llm";
import type { DroitsPinBot } from "@/lib/pinbot/acces-rules";
import type { ElementDePage } from "@/lib/pinbot/accord-rules";
import type { ContexteOutil, ResultatOutil } from "@/lib/pinbot/outils";

/**
 * L'ordinateur de PinBot, vu du worker.
 *
 * Premier lot : aucun ordinateur. Le bot fonctionne sans (recherche,
 * routines, mémoire), et ce module garde les signatures que la boucle de
 * l'agent appelle déjà.
 */
export type ModeOrdinateur = "aucun" | "texte" | "ecran";

export async function modeOrdinateur(
  _userId: string,
  _droits: DroitsPinBot,
  _vision: boolean
): Promise<ModeOrdinateur> {
  return "aucun";
}

export function outilsOrdinateur(_mode: ModeOrdinateur): OutilDeclare[] {
  return [];
}

export async function executerOutilOrdinateur(
  _nom: string,
  _args: Record<string, unknown>,
  _ctx: ContexteOutil,
  _mode: ModeOrdinateur
): Promise<ResultatOutil | null> {
  return null;
}

/** Le dernier relevé de la page du navigateur, pour juger un clic. */
export async function elementsDeLaPage(_userId: string): Promise<Record<string, ElementDePage>> {
  return {};
}
