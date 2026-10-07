/**
 * Vérifie que chaque assistant peut encore répondre en « zéro conservation ».
 *
 *   npm run openrouter:zdr
 *
 * Les requêtes exigent d'OpenRouter un fournisseur qui ne garde rien
 * (voir src/lib/openrouter-rules.ts). Un assistant posé sur un modèle sans
 * endpoint de ce type répond 404 à chaque message : ce script le dit avant
 * les utilisateurs. Il ne fait que lire, et sort en erreur si un assistant
 * actif n'a plus aucun fournisseur.
 */
import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { fournisseursZdr, type EndpointZdr } from "../src/lib/openrouter-rules";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const reponse = await fetch("https://openrouter.ai/api/v1/endpoints/zdr");
  if (!reponse.ok) throw new Error(`Liste ZDR d'OpenRouter illisible (${reponse.status}).`);
  const endpoints = ((await reponse.json()) as { data: EndpointZdr[] }).data;

  const assistants = await prisma.persona.findMany({
    where: { llmProvider: "openrouter" },
    select: { slug: true, model: true, provider: true },
    orderBy: { position: "asc" },
  });
  const cibles = [
    ...assistants.map((a) => ({ quoi: `assistant ${a.slug}`, modele: a.model, impose: a.provider })),
    ...(["OPENROUTER_MODEL", "OPENROUTER_UTILITY_MODEL"] as const)
      .filter((cle) => process.env[cle]?.trim())
      .map((cle) => ({ quoi: cle, modele: process.env[cle]!.trim(), impose: null })),
    // Même valeur par défaut que `transcrire` dans src/lib/llm.ts.
    { quoi: "dictée", modele: process.env.OPENROUTER_STT_MODEL?.trim() || "openai/whisper-large-v3-turbo", impose: null },
  ];

  let enPanne = 0;
  for (const c of cibles) {
    const fournisseurs = fournisseursZdr(c.modele, c.impose, endpoints);
    if (fournisseurs.length === 0) enPanne += 1;
    console.log(
      `${fournisseurs.length ? "ok   " : "PANNE"} ${c.quoi} — ${c.modele}${c.impose ? ` (imposé : ${c.impose})` : ""}` +
        (fournisseurs.length ? ` : ${fournisseurs.slice(0, 4).join(", ")}${fournisseurs.length > 4 ? "…" : ""}` : " : aucun fournisseur zéro conservation"),
    );
  }
  console.log(
    enPanne
      ? `\n${enPanne} sur ${cibles.length} ne répondront plus. Changez leur modèle (ou retirez le fournisseur imposé) dans la console.`
      : `\n${cibles.length} vérifiés : tous ont un fournisseur zéro conservation.`,
  );
  // La génération d'images ne passe pas par ces réglages : l'API Images
  // d'OpenRouter ne les accepte pas. Seul le réglage du compte la couvre.
  if (process.env.OPENROUTER_IMAGE_MODEL) {
    console.log(
      "Images : activez « ZDR endpoints only » dans les réglages de confidentialité du compte OpenRouter, l'API ne permet pas de l'exiger par requête.",
    );
  }
  if (enPanne) process.exitCode = 1;
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect().then(() => pool.end()));
