import "server-only";

import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { complete, parseJsonObject, type LlmProvider, type Usage } from "@/lib/llm";
import { journal } from "@/lib/journal";
import {
  adressePrivee,
  consigneDecision,
  consigneRecherche,
  lireDecision,
  lireRecherche,
  MAX_OCTETS_REFERENCE,
  typeReference,
  urlAcceptable,
} from "@/lib/images-references-rules";

type Assistant = { llmProvider: LlmProvider; model: string; provider: string | null };

/**
 * Prépare une génération d'image : prompt enrichi et références jointes
 * quand la demande vise un sujet précis, la demande telle quelle sinon.
 * N'échoue jamais — sans références, on dessine quand même.
 */
export async function preparerImage(
  demande: string,
  assistant: Assistant,
  facturer: (usage: Usage) => Promise<void>,
): Promise<{ prompt: string; references: string[] }> {
  try {
    const decision = await complete({
      llmProvider: assistant.llmProvider,
      model: assistant.model,
      provider: assistant.provider,
      messages: [{ role: "user", content: consigneDecision(demande) }],
      temperature: 0,
      maxTokens: 200,
      effort: "low",
    });
    await facturer(decision.usage);
    const d = lireDecision(parseJsonObject(decision.text));
    if (!d.reference || !d.recherche) return { prompt: demande, references: [] };

    const recherche = await complete({
      llmProvider: assistant.llmProvider,
      model: assistant.model,
      provider: assistant.provider,
      messages: [{ role: "user", content: consigneRecherche(demande, d.recherche) }],
      webSearch: true,
      temperature: 0.2,
      maxTokens: 1200,
      effort: "low",
    });
    await facturer(recherche.usage);
    const r = lireRecherche(parseJsonObject(recherche.text), demande);
    const telechargees = await Promise.all(r.images.map((url) => telecharger(url).catch(() => null)));
    return { prompt: r.prompt, references: telechargees.filter((x): x is string => x !== null) };
  } catch (erreur) {
    journal.erreur("Recherche de références pour une image", erreur);
    return { prompt: demande, references: [] };
  }
}

/**
 * Le nom d'hôte est contrôlé une fois résolu, au moment de la connexion :
 * contrôler l'URL puis laisser `fetch` résoudre de son côté laisserait un
 * DNS complaisant répondre une adresse publique, puis une adresse interne.
 */
const lookupPublic: typeof lookup = ((hote: string, options: object, rappel: (e: Error | null, a: unknown, f?: number) => void) => {
  lookup(hote, { ...options, all: false }, (erreur, adresse, famille) => {
    if (erreur) return rappel(erreur, adresse, famille);
    if (adressePrivee(adresse as string)) return rappel(new Error("Adresse interne refusée."), adresse, famille);
    rappel(null, adresse, famille);
  });
}) as typeof lookup;

function telecharger(url: string, sauts = 3): Promise<string> {
  return new Promise((resoudre, rejeter) => {
    if (!urlAcceptable(url)) return rejeter(new Error("Lien refusé."));
    const client = url.startsWith("https:") ? https : http;
    const req = client.get(url, {
      lookup: lookupPublic,
      timeout: 8000,
      // Wikimedia et d'autres refusent les requêtes sans agent identifiable.
      headers: { "User-Agent": "PinAI/1.0 (+https://ai.pinstudio.ch)", Accept: "image/*" },
    }, (res) => {
      const statut = res.statusCode ?? 0;
      if (statut >= 300 && statut < 400 && res.headers.location && sauts > 0) {
        res.resume();
        return telecharger(new URL(res.headers.location, url).toString(), sauts - 1).then(resoudre, rejeter);
      }
      const type = typeReference(res.headers["content-type"] ?? null);
      if (statut !== 200 || !type) {
        res.resume();
        return rejeter(new Error(`Pas une image (${statut}).`));
      }
      const morceaux: Buffer[] = [];
      let taille = 0;
      res.on("data", (m: Buffer) => {
        taille += m.length;
        if (taille > MAX_OCTETS_REFERENCE) {
          req.destroy();
          return rejeter(new Error("Image trop lourde."));
        }
        morceaux.push(m);
      });
      res.on("end", () => resoudre(`data:${type};base64,${Buffer.concat(morceaux).toString("base64")}`));
      res.on("error", rejeter);
    });
    req.on("timeout", () => req.destroy(new Error("Délai dépassé.")));
    req.on("error", rejeter);
  });
}
