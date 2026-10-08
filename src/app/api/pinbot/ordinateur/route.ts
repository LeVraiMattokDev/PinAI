import { z } from "zod";
import { ajouterEvenement } from "@/lib/pinbot/journal";
import { gardePinBot } from "@/lib/pinbot/garde";
import {
  allumerOrdinateur,
  eteindre,
  ErreurOrdinateur,
  etatOrdinateur,
  prendreLaMain,
  rendreLaMain,
} from "@/lib/pinbot/ordinateur";
import { textesServeur } from "@/lib/langue";
import { T_API_PINBOT } from "@/lib/textes/api-pinbot";

/** L'état de l'ordinateur et l'adresse de son écran, en lecture seule ou en main. */
export async function GET() {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  return Response.json(await etatOrdinateur(g.userId, g.droits.plan));
}

const corps = z.object({ action: z.enum(["allumer", "eteindre", "prendre", "rendre"]) });

export async function POST(request: Request) {
  const g = await gardePinBot();
  if ("erreur" in g) return g.erreur;
  const parsed = corps.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: (await textesServeur(T_API_PINBOT)).actionInconnue }, { status: 400 });

  try {
    switch (parsed.data.action) {
      case "allumer":
        await allumerOrdinateur(g.userId, g.droits.plan);
        break;
      case "eteindre":
        await eteindre(g.userId);
        break;
      case "prendre":
        await prendreLaMain(g.userId, g.droits.plan);
        await ajouterEvenement(g.pinbot.id, "ordinateur", { action: "prise" });
        break;
      case "rendre": {
        const reprise = await rendreLaMain(g.userId);
        await ajouterEvenement(g.pinbot.id, "ordinateur", { action: "rendue" });
        if (reprise) await ajouterEvenement(reprise.pinbotId, "tache", { statut: "en_file" }, reprise.tacheId);
        break;
      }
    }
  } catch (e) {
    if (e instanceof ErreurOrdinateur) return Response.json({ error: e.message }, { status: 409 });
    throw e;
  }
  return Response.json(await etatOrdinateur(g.userId, g.droits.plan));
}
