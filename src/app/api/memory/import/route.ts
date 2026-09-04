import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { journal } from "@/lib/journal";
import { addMemoryIfNew, consolidateIfNeeded } from "@/lib/memory";
import { modelSettings } from "@/lib/cms/model";
import {
  complete,
  messagePourUtilisateur,
  parseJsonObject,
} from "@/lib/openrouter";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { quotaFor, recordUsage } from "@/lib/usage";

/**
 * Import de la mémoire d'un autre assistant.
 *
 * L'utilisateur copie un texte depuis ses paramètres, le colle chez son
 * assistant habituel, et rapporte ici la réponse. PinAI la trie et n'en garde
 * que des notes : aucun message n'est créé, aucune conversation n'est ouverte.
 * Ce qui arrive n'est pas une consigne — c'est le premier point du prompt de
 * tri, et la raison pour laquelle ce texte ne rejoint jamais un fil.
 *
 * Autant de fois qu'on veut, et compté dans le quota.
 *
 * L'opération était bornée à une par compte parce qu'elle coûte un appel sur
 * un texte long. Ce n'était pas la bonne borne : elle interdisait de reprendre
 * un import raté, de compléter sa mémoire depuis un deuxième assistant, ou de
 * recommencer six mois plus tard. Le quota dit la même chose sans rien
 * interdire — celui qui importe beaucoup consomme son forfait, et le voit
 * descendre.
 *
 * À tarif réduit, parce que le tri n'est pas une conversation : le compte n'en
 * retire aucune réponse, seulement des notes, et le faire payer plein tarif
 * dissuaderait de l'opération qui rend PinAI utile dès le premier message.
 */

/** Ce qu'un import pèse dans le quota : 60 % de ce qu'il a réellement coûté. */
const PART_QUOTA = 0.6;

/** Au-delà, ce n'est plus une mémoire mais un dossier. */
const MAX_CARACTERES = 20_000;
/** En deçà, il n'y a rien à trier. */
const MIN_CARACTERES = 40;
/** Ce qu'un import peut ajouter au plus, quoi qu'en dise le modèle. */
const MAX_NOTES = 40;

const schema = z.object({
  texte: z
    .string()
    .trim()
    .min(MIN_CARACTERES, "Le texte collé est trop court pour en tirer quoi que ce soit.")
    .max(MAX_CARACTERES, "Le texte collé dépasse 20 000 caractères."),
});

type Extraction = { memories?: { key?: unknown; content?: unknown }[] };

export async function POST(request: Request) {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Non connecté." }, { status: 401 });

  // Ce qui reste après la levée de la limite « une fois par compte » : un
  // frein aux rafales, pas un plafond de coût — c'est le quota qui tient le
  // coût. Assez large pour reprendre deux assistants d'affilée et se tromper
  // une fois, trop étroit pour boucler.
  const verdict = rateLimit(`import:${userId}`, 6, 10 * 60 * 1000);
  if (!verdict.ok) {
    return tooManyRequests(verdict, "Trop d'essais d'affilée. Patientez.");
  }
  const parIp = rateLimit(`import-ip:${clientIp(request)}`, 10, 60 * 60 * 1000);
  if (!parIp.ok) {
    return tooManyRequests(parIp, "Trop d'imports depuis cette connexion.");
  }

  const reglages = await prisma.userSettings.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });

  if (!reglages.memoryEnabled) {
    return Response.json(
      {
        error:
          "La mémoire est désactivée sur ce compte : il n'y a nulle part où ranger ces notes.",
        code: "MEMOIRE_COUPEE",
      },
      { status: 409 },
    );
  }

  const quota = await quotaFor(userId);
  if (quota.exceeded) {
    return Response.json(
      {
        error:
          "Vous avez atteint la limite incluse dans votre forfait pour cette semaine.",
        code: "QUOTA_EXCEEDED",
      },
      { status: 402 },
    );
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Requête invalide." },
      { status: 400 },
    );
  }

  const model = await modelSettings();

  let brut: string;
  let finish: string | null = null;
  try {
    const { text, usage, finish: raison } = await complete({
      model: model.utilityModel,
      temperature: 0,
      effort: model.effort,
      // Le budget couvre trois choses, pas une : le brouillon que le modèle
      // écrit avant de répondre — obligatoire chez GLM, jamais montré —, les
      // quarante notes au plus, et les accolades autour. À 2 000 jetons, la
      // réflexion mangeait le tout sur un texte un peu long, et le JSON
      // arrivait coupé au milieu d'une note : illisible, donc zéro note, donc
      // un message qui accusait le texte collé.
      maxTokens: 6000,
      messages: [
        { role: "system", content: model.importPrompt },
        { role: "user", content: parsed.data.texte },
      ],
    });
    brut = text;
    finish = raison;
    // La consommation est enregistrée même quand le tri ne donne rien : le
    // modèle a tourné, et ce qu'il a coûté ne s'efface pas parce que la
    // réponse déçoit.
    await recordUsage(userId, "MEMORY", model.utilityModel, usage, PART_QUOTA);
  } catch (erreur) {
    // Le détail — statut du fournisseur, modèle, état du compte — part au
    // journal, où il sert au diagnostic. L'utilisateur, lui, reçoit la même
    // phrase que dans le chat : « trop de demandes », « service
    // indisponible », « texte trop long » disent chacune quoi faire, là où un
    // « réessayez dans un moment » unique ne disait rien et laissait croire à
    // un problème passager même quand il n'y en avait pas.
    journal.erreur("Import de mémoire impossible", erreur);
    return Response.json(
      { error: messagePourUtilisateur(erreur) },
      { status: 502 },
    );
  }

  /*
   * Deux échecs qui se ressemblaient, et qui n'ont rien à voir.
   *
   * Une réponse qu'on ne sait pas lire n'est pas un texte sans matière : la
   * première est notre faute, la seconde celle du presse-papier. Les
   * confondre revenait à répondre « vérifiez que vous avez bien collé la
   * réponse » à quelqu'un qui avait tout fait correctement.
   */
  const extraction = parseJsonObject<Extraction>(brut);
  if (extraction === null) {
    journal.erreur(
      "Réponse d'import illisible",
      `arrêt ${finish ?? "inconnu"}, ${brut.length} caractères : ${brut.slice(0, 300)}`,
    );
    return Response.json(
      {
        error:
          finish === "length"
            ? "Le texte collé est trop long pour être trié d'un seul tenant. Réessayez avec la moitié."
            : "PinAI n'a pas su lire ce que le modèle a répondu. Réessayez dans un moment.",
        code: finish === "length" ? "REPONSE_COUPEE" : "REPONSE_ILLISIBLE",
      },
      { status: 502 },
    );
  }

  const notes = (extraction.memories ?? [])
    .map((m) => ({
      key: typeof m.key === "string" ? m.key.slice(0, 40) : null,
      content: typeof m.content === "string" ? m.content.trim() : "",
    }))
    .filter((m) => m.content.length > 3)
    .slice(0, MAX_NOTES);

  // Rien de retenu : on ne consomme pas l'unique essai. Le texte collé était
  // sans doute une réponse d'excuse de l'autre assistant, pas une mémoire.
  if (notes.length === 0) {
    // Le seul chemin d'échec qui n'écrivait rien, et donc le seul qu'on ne
    // pouvait pas instruire : l'utilisateur voyait un message, le journal ne
    // gardait aucune trace. Un avertissement, et non une erreur — un texte
    // sans matière est un cas normal, il ne réveille personne la nuit — mais
    // il dit ce que le modèle a répondu, ce qui suffit à trancher entre « le
    // texte ne disait rien » et « le tri s'est trompé ».
    journal.avert(
      "Import sans note retenue",
      `arrêt ${finish ?? "inconnu"}, réponse de ${brut.length} caractères : ${brut.slice(0, 200)}`,
    );
    return Response.json(
      {
        error:
          "Rien à retenir dans ce texte. Vérifiez que vous avez bien collé la réponse de l'autre assistant.",
        code: "RIEN_A_RETENIR",
      },
      { status: 422 },
    );
  }

  let ajoutees = 0;
  for (const note of notes) {
    try {
      // Le contrôle de doublon vaut aussi ici : un import qui suit quelques
      // conversations ne doit pas réécrire ce qui est déjà su.
      if (await addMemoryIfNew(userId, note.content, note.key)) ajoutees += 1;
    } catch (erreur) {
      journal.erreur("Note importée refusée", erreur);
    }
  }

  // La date ne ferme plus rien : elle dit quand a eu lieu le dernier import,
  // sur la page des paramètres.
  await prisma.userSettings.update({
    where: { userId },
    data: { memoryImportedAt: new Date() },
  });

  if (ajoutees > 0) await consolidateIfNeeded(userId);

  return Response.json({ ajoutees, lues: notes.length });
}
