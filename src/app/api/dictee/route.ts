import { currentUserId } from "@/lib/auth";
import { lireDictee } from "@/lib/dictee-rules";
import { journal } from "@/lib/journal";
import { transcrire } from "@/lib/llm";
import { adresseNonConfirmee } from "@/lib/pinbot/garde";
import { rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { quotaFor, recordUsage } from "@/lib/usage";

/**
 * Une dictée : le son part, le texte revient dans le champ de saisie.
 *
 * Elle coûte comme un message : même compte confirmé, même budget, et le
 * coût réel renvoyé par le fournisseur est retiré du forfait. Le nom du
 * modèle ne redescend pas jusqu'au navigateur.
 */
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  const nonConfirmee = await adresseNonConfirmee(userId);
  if (nonConfirmee) return nonConfirmee;

  const verdict = rateLimit(`dictee:${userId}`, 30, 10 * 60 * 1000);
  if (!verdict.ok) return tooManyRequests(verdict, "Trop de dictées d'affilée. Patientez un instant.");

  const quota = await quotaFor(userId);
  if (quota.exceeded) {
    return Response.json({ error: "Votre budget de la semaine est atteint." }, { status: 402 });
  }

  const dictee = lireDictee(await request.json().catch(() => null));
  if ("erreur" in dictee) return Response.json({ error: dictee.erreur }, { status: 400 });

  try {
    const r = await transcrire(dictee.audio, dictee.format);
    await recordUsage(userId, "TRANSCRIPTION", r.model, r.usage);
    return Response.json({ texte: r.texte });
  } catch (e) {
    journal.erreur("Dictée non transcrite", e);
    return Response.json({ error: "La dictée n'a pas pu être transcrite. Réessayez." }, { status: 502 });
  }
}
