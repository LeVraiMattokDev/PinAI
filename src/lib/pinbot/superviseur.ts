import "server-only";

/**
 * Le client du superviseur, pour le worker et les routes du site.
 *
 * Non configuré (`PINBOT_SUPERVISEUR_URL` absente), PinBot fonctionne sans
 * ordinateur : c'est l'état d'une installation qui n'a pas encore Docker.
 */

const URL_SUPERVISEUR = process.env.PINBOT_SUPERVISEUR_URL?.replace(/\/$/, "") ?? "";
const JETON = process.env.PINBOT_SUPERVISEUR_JETON ?? "";

export function superviseurConfigure() {
  return URL_SUPERVISEUR !== "" && JETON.length >= 32;
}

async function appel<T>(chemin: string, init: RequestInit = {}, delaiMs = 130_000): Promise<T> {
  const r = await fetch(`${URL_SUPERVISEUR}${chemin}`, {
    ...init,
    headers: { Authorization: `Bearer ${JETON}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(delaiMs),
  });
  const corps = (await r.json().catch(() => ({}))) as { erreur?: string };
  if (!r.ok) throw new Error(corps.erreur ?? `Superviseur : HTTP ${r.status}`);
  return corps as T;
}

const chemin = (userId: string) => `/ordinateurs/${encodeURIComponent(userId)}`;

export const superviseur = {
  etat: (userId: string) => appel<{ etat: "absent" | "allume" | "eteint"; port: number | null }>(chemin(userId)),
  allumer: (userId: string) => appel<{ port: number }>(`${chemin(userId)}/allumer`, { method: "POST" }, 150_000),
  eteindre: (userId: string) => appel<{ ok: true }>(`${chemin(userId)}/eteindre`, { method: "POST" }),
  detruire: (userId: string) => appel<{ ok: true }>(chemin(userId), { method: "DELETE" }),
  executer: (
    userId: string,
    argv: string[],
    options: { entree?: string; entreeBase64?: string; delaiMs?: number; binaire?: boolean } = {}
  ) =>
    appel<{ code: number; sortie: string; erreur: string; tronque: boolean }>(
      `${chemin(userId)}/executer`,
      { method: "POST", body: JSON.stringify({ argv, ...options }) },
      (options.delaiMs ?? 60_000) + 10_000
    ),
};
