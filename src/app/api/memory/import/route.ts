import { z } from "zod";
import { currentUserId } from "@/lib/auth";
import { journal } from "@/lib/journal";
import { addImportedMemories, consolidateIfNeeded } from "@/lib/memory";
import { modelSettings } from "@/lib/cms/model";
import {
  complete,
  messagePourUtilisateur,
  parseJsonObject,
} from "@/lib/llm";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";
import { decouper } from "@/lib/tranches";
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
 *
 * On colle tout d'un coup, quelle que soit la longueur. Ce n'est pas à
 * quelqu'un qui rapporte deux ans de mémoire de la couper en deux parce que
 * la fenêtre du modèle est ce qu'elle est : le texte se découpe ici, en
 * tranches qui tombent sur des fins de ligne, et chaque tranche est triée à
 * son tour. L'utilisateur ne voit qu'un envoi et qu'un compte de notes.
 */

/** Ce qu'un import pèse dans le quota : 60 % de ce qu'il a réellement coûté. */
const PART_QUOTA = 0.6;

/**
 * Ce qu'on donne au modèle d'un seul tenant.
 *
 * Assez pour que la plupart des imports tiennent en un appel — le cas courant
 * ne paie rien pour le cas rare —, assez peu pour que le brouillon du modèle
 * et les notes tiennent ensemble dans le budget de sortie.
 */
const TAILLE_TRANCHE = 20_000;

/**
 * Garde-fou, et non limite de produit.
 *
 * Il ne borne pas ce qu'on peut importer mais ce qu'on accepte de recevoir
 * dans un corps de requête : au-delà, ce n'est plus une mémoire rapportée
 * d'un autre assistant, c'est un envoi qui n'a pas lieu d'être. Dix tranches,
 * là où un import ordinaire en fait une.
 */
const MAX_CARACTERES = 200_000;
/** En deçà, il n'y a rien à trier. */
const MIN_CARACTERES = 40;
/** Ce qu'une tranche peut ajouter au plus, quoi qu'en dise le modèle. */
const MAX_NOTES_PAR_TRANCHE = 40;

const schema = z.object({
  texte: z
    .string()
    .trim()
    .min(MIN_CARACTERES, "Le texte collé est trop court pour en tirer quoi que ce soit.")
    .max(
      MAX_CARACTERES,
      "Le texte collé dépasse 200 000 caractères. Ce n'est plus une mémoire, gardez-en l'essentiel.",
    ),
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

  /*
   * Une tranche, un appel, et on additionne.
   *
   * Les tranches ne s'appellent pas en parallèle : le fournisseur limite le
   * débit, et dix requêtes lancées ensemble reviendraient en 429 là où dix
   * requêtes à la suite passent. Un import long prend donc du temps — c'est
   * le prix d'un texte long, et il reste inférieur au délai du proxy.
   */
  const tranches = decouper(parsed.data.texte, TAILLE_TRANCHE);

  const notes: { key: string | null; content: string }[] = [];
  let echec: unknown = null;
  let illisibles = 0;
  let derniereRaison: string | null = null;

  for (const [rang, tranche] of tranches.entries()) {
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
        // réflexion mangeait le tout et le JSON arrivait coupé au milieu d'une
        // note : illisible, donc zéro note, donc un message qui accusait le
        // texte collé.
        maxTokens: 6000,
        messages: [
          { role: "system", content: model.importPrompt },
          { role: "user", content: tranche },
        ],
      });
      brut = text;
      finish = raison;
      derniereRaison = raison;
      // La consommation est enregistrée même quand le tri ne donne rien : le
      // modèle a tourné, et ce qu'il a coûté ne s'efface pas parce que la
      // réponse déçoit.
      await recordUsage(userId, "MEMORY", model.utilityModel, usage, PART_QUOTA);
    } catch (erreur) {
      // Une tranche qui échoue n'emporte pas les autres : sur un texte long,
      // perdre neuf tranches réussies parce que la dixième a été refusée
      // serait absurde. Le détail — statut du fournisseur, modèle, état du
      // compte — part au journal ; l'utilisateur ne verra ce message que si
      // rien n'a abouti.
      journal.erreur(
        `Import de mémoire impossible (tranche ${rang + 1}/${tranches.length})`,
        erreur,
      );
      echec = erreur;
      continue;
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
      // La forme suffit à diagnostiquer, et le fond n'a rien à faire ici :
      // `brut` est ce que le modèle a extrait d'une mémoire personnelle —
      // santé, famille, finances — et ERREUR est le niveau qui pousse vers
      // le salon Slack ou Discord de `ALERTE_WEBHOOK_URL`.
      journal.erreur(
        `Réponse d'import illisible (tranche ${rang + 1}/${tranches.length})`,
        `arrêt ${finish ?? "inconnu"}, ${brut.length} caractères`,
      );
      illisibles += 1;
      continue;
    }

    notes.push(
      ...(extraction.memories ?? [])
        .map((m) => ({
          key: typeof m.key === "string" ? m.key.slice(0, 40) : null,
          content: typeof m.content === "string" ? m.content.trim() : "",
        }))
        .filter((m) => m.content.length > 3)
        .slice(0, MAX_NOTES_PAR_TRANCHE),
    );

    // Le quota se revérifie entre les tranches : un texte très long peut le
    // franchir en cours de route, et continuer reviendrait à facturer un
    // dépassement que le compte n'a pas choisi. On garde ce qui est acquis.
    if (rang < tranches.length - 1 && (await quotaFor(userId)).exceeded) {
      journal.avert(
        "Import interrompu par le quota",
        `${rang + 1} tranche(s) sur ${tranches.length}`,
      );
      break;
    }
  }

  // Rien de retenu, et il faut dire pourquoi : le modèle n'a pas répondu, sa
  // réponse était illisible, ou le texte ne disait rien. Trois causes, trois
  // messages — le premier est notre faute, le dernier celle du presse-papier.
  if (notes.length === 0) {
    if (echec !== null) {
      return Response.json(
        { error: messagePourUtilisateur(echec) },
        { status: 502 },
      );
    }
    if (illisibles > 0) {
      return Response.json(
        {
          error:
            derniereRaison === "length"
              ? "PinAI n'a pas réussi à trier ce texte d'un seul tenant. Réessayez, ou retirez-en une partie."
              : "PinAI n'a pas su lire ce que le modèle a répondu. Réessayez dans un moment.",
          code:
            derniereRaison === "length" ? "REPONSE_COUPEE" : "REPONSE_ILLISIBLE",
        },
        { status: 502 },
      );
    }
    // Le seul chemin d'échec qui n'écrivait rien, et donc le seul qu'on ne
    // pouvait pas instruire : l'utilisateur voyait un message, le journal ne
    // gardait aucune trace. Un avertissement, et non une erreur — un texte
    // sans matière est un cas normal, il ne réveille personne la nuit.
    journal.avert(
      "Import sans note retenue",
      `${tranches.length} tranche(s), arrêt ${derniereRaison ?? "inconnu"}`,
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

  // Le contrôle de doublon vaut aussi ici : un import qui suit quelques
  // conversations ne doit pas réécrire ce qui est déjà su. Il se fait en une
  // seule passe, sans relire le compte entier à chaque note.
  let ajoutees = 0;
  try {
    ajoutees = await addImportedMemories(userId, notes);
  } catch (erreur) {
    journal.erreur("Notes importées refusées", erreur);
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
