/**
 * Journal du serveur, et alerte quand quelque chose casse.
 *
 * Les `console.error` semés dans le code partaient dans les fichiers de PM2,
 * où personne ne va jamais les lire. Ils passent maintenant par ici : une
 * ligne de forme fixe, horodatée, qui se retrouve à la lecture (`pm2 logs`)
 * comme au filtrage (`grep ERREUR`), et — si `ALERTE_WEBHOOK_URL` est
 * renseigné — un message poussé là où quelqu'un le verra.
 *
 * La machine est chez l'association, derrière une connexion domestique :
 * savoir qu'elle va mal avant les utilisateurs est le seul moyen d'honorer la
 * page de statut.
 *
 * Ce module n'importe pas `server-only` : `instrumentation.ts` s'en sert, et
 * Next le compile hors de la couche React où ce marqueur a un sens.
 */

type Niveau = "INFO" | "AVERT" | "ERREUR";

/** Ce qu'on retient d'une erreur, quelle que soit sa forme. */
function detail(cause: unknown): { message: string; pile?: string } {
  if (cause instanceof Error) {
    return { message: cause.message, pile: cause.stack };
  }
  if (cause === undefined) return { message: "" };
  if (typeof cause === "string") return { message: cause };
  try {
    return { message: JSON.stringify(cause) };
  } catch {
    return { message: String(cause) };
  }
}

/**
 * Une alerte par sujet et par quart d'heure.
 *
 * Un fournisseur qui tombe fait échouer toutes les requêtes à la fois : sans
 * ce frein, la première panne noierait la boîte de réception et la suivante
 * passerait inaperçue.
 */
const REPIT_MS = 15 * 60 * 1000;
const derniereAlerte = new Map<string, number>();

function alerter(niveau: Niveau, sujet: string, message: string) {
  const url = process.env.ALERTE_WEBHOOK_URL;
  if (!url) return;

  const maintenant = Date.now();
  const precedente = derniereAlerte.get(sujet) ?? 0;
  if (maintenant - precedente < REPIT_MS) return;
  derniereAlerte.set(sujet, maintenant);

  const texte = `PinAI — ${niveau} — ${sujet}${message ? ` : ${message}` : ""}`;

  // `text` pour Slack, `content` pour Discord : chacun ignore la clé de
  // l'autre. Une seule requête sert donc les deux, sans configuration.
  void fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: texte, content: texte }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => {
    // Une alerte qui échoue ne doit pas faire tomber ce qu'elle signale.
  });
}

function ecrire(niveau: Niveau, sujet: string, cause?: unknown) {
  const { message, pile } = detail(cause);
  const ligne = `[${new Date().toISOString()}] ${niveau} ${sujet}${
    message ? ` : ${message}` : ""
  }`;

  if (niveau === "INFO") console.log(ligne);
  else console.error(pile ? `${ligne}\n${pile}` : ligne);

  if (niveau === "ERREUR") alerter(niveau, sujet, message);
}

export const journal = {
  info: (sujet: string, cause?: unknown) => ecrire("INFO", sujet, cause),
  /** Anormal, mais l'application continue et l'utilisateur ne voit rien. */
  avert: (sujet: string, cause?: unknown) => ecrire("AVERT", sujet, cause),
  /**
   * Quelque chose n'a pas eu lieu. C'est ce qui déclenche une alerte.
   *
   * `sujet` et `cause` partent tels quels dans le salon d'équipe de
   * `ALERTE_WEBHOOK_URL`, qui est un tiers. N'y mettez donc jamais de contenu
   * venant d'un utilisateur — message, mémoire, document, adresse — mais sa
   * forme : un identifiant, un compte, une longueur, un code d'erreur.
   */
  erreur: (sujet: string, cause?: unknown) => ecrire("ERREUR", sujet, cause),
};
