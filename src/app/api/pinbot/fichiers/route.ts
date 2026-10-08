import { gardePinBot } from "@/lib/pinbot/garde";
import { aUnOrdinateur } from "@/lib/pinbot/acces-rules";
import { deposerFichier, ErreurOrdinateur, listerFichiers } from "@/lib/pinbot/ordinateur";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

/** Taille maximale d'un fichier déposé : le superviseur relaie en mémoire. */
const DEPOT_MAX = 4 * 1024 * 1024;

/** Le contenu d'un dossier de l'ordinateur. */
export async function GET(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  if (!aUnOrdinateur(g.droits.plan)) return Response.json({ error: (await textesServeur(T_API_PINBOT)).pasDOrdinateur }, { status: 403 });
  const chemin = new URL(request.url).searchParams.get("chemin") ?? "";
  try {
    return Response.json({ chemin, fichiers: await listerFichiers(g.userId, chemin) });
  } catch (e) {
    if (e instanceof ErreurOrdinateur) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}

/** Dépose un fichier dans le dossier courant, pour que le bot s'en serve. */
export async function POST(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  if (!aUnOrdinateur(g.droits.plan)) return Response.json({ error: (await textesServeur(T_API_PINBOT)).pasDOrdinateur }, { status: 403 });
  const formulaire = await request.formData().catch(() => null);
  const fichier = formulaire?.get("fichier");
  const dossier = String(formulaire?.get("chemin") ?? "");
  if (!(fichier instanceof File)) return Response.json({ error: (await textesServeur(T_API_PINBOT)).aucunFichier }, { status: 400 });
  if (fichier.size > DEPOT_MAX) return Response.json({ error: (await textesServeur(T_API_PINBOT)).fichierTropLourd }, { status: 413 });
  const nom = fichier.name.replace(/[/\\\0]/g, "_").slice(0, 200) || "fichier";
  try {
    await deposerFichier(g.userId, `${dossier}/${nom}`, Buffer.from(await fichier.arrayBuffer()));
  } catch (e) {
    if (e instanceof ErreurOrdinateur) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
  return Response.json({ ok: true }, { status: 201 });
}
