import { gardePinBot } from "@/lib/pinbot/garde";
import { aUnOrdinateur } from "@/lib/pinbot/acces-rules";
import { ErreurOrdinateur, lireFichier } from "@/lib/pinbot/ordinateur";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

/**
 * Télécharge un fichier de l'ordinateur. Toujours en pièce jointe et en type
 * neutre : un fichier produit par le bot (ou par une page qu'il a visitée)
 * ne doit pas pouvoir s'exécuter comme une page de PinAI.
 */
export async function GET(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  if (!aUnOrdinateur(g.droits.plan)) return Response.json({ error: (await textesServeur(T_API_PINBOT)).pasDOrdinateur }, { status: 403 });
  const chemin = new URL(request.url).searchParams.get("chemin") ?? "";
  const nom = chemin.split("/").pop() || "fichier";
  try {
    const contenu = await lireFichier(g.userId, chemin);
    return new Response(new Uint8Array(contenu), {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nom)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof ErreurOrdinateur) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
}
