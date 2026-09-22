import "server-only";

/**
 * Limitation de débit en mémoire.
 *
 * Suffisant pour le déploiement prévu : PM2 en mode « fork », une seule
 * instance. Si vous passez en cluster ou sur plusieurs machines, chaque
 * instance aura son propre compteur — il faudra alors déplacer les fenêtres
 * dans Redis. Le seul point à changer est ce fichier.
 */

type Window = { hits: number[]; };

const buckets = new Map<string, Window>();
let lastSweep = Date.now();

/** Purge périodique : sans elle la carte grossirait indéfiniment. */
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, w] of buckets) {
    if (w.hits.length === 0 || now - w.hits[w.hits.length - 1] > 3_600_000) {
      buckets.delete(key);
    }
  }
}

export type RateVerdict = { ok: boolean; retryAfterSeconds: number };

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number
): RateVerdict {
  const now = Date.now();
  sweep(now);

  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => now - t < windowMs);

  if (bucket.hits.length >= limit) {
    const oldest = bucket.hits[0];
    buckets.set(key, bucket);
    return {
      ok: false,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((windowMs - (now - oldest)) / 1000)
      ),
    };
  }

  bucket.hits.push(now);
  buckets.set(key, bucket);
  return { ok: true, retryAfterSeconds: 0 };
}

/**
 * Adresse de l'appelant.
 *
 * `x-forwarded-for` est une liste à laquelle chaque relais ajoute une entrée
 * à droite. La partie gauche vient donc du client et ne prouve rien : un
 * appelant qui envoie son propre en-tête se donne une clé neuve à chaque
 * requête et échappe à toutes les bornes ci-dessus. Notre nginx étant le
 * seul relais de confiance, la seule entrée digne de foi est la dernière,
 * celle qu'il vient d'ajouter.
 */
export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const relais = forwarded
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
    if (relais.length) return relais[relais.length - 1];
  }
  return request.headers.get("x-real-ip") ?? "inconnu";
}

/** Réponse 429 prête à retourner. */
export function tooManyRequests(verdict: RateVerdict, message: string, format: "web" | "api" = "web") {
  return Response.json(
    { error: format === "api" ? { message, type: "rate_limit_error" } : message, retryAfter: verdict.retryAfterSeconds },
    {
      status: 429,
      headers: { "Retry-After": String(verdict.retryAfterSeconds), "Cache-Control": "private, no-store" },
    }
  );
}
