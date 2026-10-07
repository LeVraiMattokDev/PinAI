/**
 * Retire les sièges gratuits des équipes, et les équipes qui n'ont plus rien.
 *
 *   npm run equipes:sieges-gratuits                 # liste, sans rien toucher
 *   npm run equipes:sieges-gratuits -- --appliquer  # retire et supprime
 *
 * Une équipe paie désormais ses places : les sièges Free ne se créent plus
 * (voir forfaitPourSieges). Ceux qui existent déjà sont retirés ; la personne
 * qui l'occupait retombe sur son forfait personnel. Une équipe à qui il ne
 * reste aucun siège est supprimée, avec ses membres, ses espaces et sa base
 * de connaissances, et son abonnement Stripe est résilié.
 *
 * Sans `--appliquer`, rien n'est écrit : c'est la liste qu'on relit avant de
 * décider. Il n'y a pas de sauvegarde de la base à ce jour.
 */
import "dotenv/config";
import Stripe from "stripe";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const appliquer = process.argv.includes("--appliquer");
  const equipes = await prisma.organization.findMany({
    where: { seats: { some: { plan: { priceMonthlyCents: { lte: 0 } } } } },
    select: {
      id: true,
      name: true,
      owner: { select: { email: true } },
      billing: { select: { stripeSubscriptionId: true, status: true } },
      seats: { select: { id: true, user: { select: { email: true } }, plan: { select: { name: true, priceMonthlyCents: true } } } },
    },
    orderBy: { createdAt: "asc" },
  });

  console.log(appliquer ? "Sièges gratuits — application.\n" : "Sièges gratuits — lecture seule. Ajoutez --appliquer pour retirer.\n");
  if (equipes.length === 0) {
    console.log("Aucune équipe n'a de siège gratuit.");
    return;
  }

  const stripe = process.env.STRIPE_SECRET_KEY ? new Stripe(process.env.STRIPE_SECRET_KEY) : null;
  let sieges = 0;
  let supprimees = 0;
  for (const e of equipes) {
    const gratuits = e.seats.filter((s) => s.plan.priceMonthlyCents <= 0);
    const restants = e.seats.length - gratuits.length;
    const occupes = gratuits.filter((s) => s.user).map((s) => s.user!.email);
    sieges += gratuits.length;
    const verdict = restants === 0 ? "ÉQUIPE SUPPRIMÉE (plus aucun siège)" : `${restants} siège(s) payant(s) restent`;
    console.log(`• ${e.name} — propriétaire ${e.owner.email}`);
    console.log(`  ${gratuits.length} siège(s) gratuit(s) retiré(s)${occupes.length ? `, occupés par : ${occupes.join(", ")}` : ", aucun occupé"}`);
    console.log(`  → ${verdict}`);
    if (!appliquer) continue;

    if (restants === 0) {
      const sub = e.billing?.stripeSubscriptionId;
      if (sub && stripe && ["active", "trialing", "past_due"].includes(e.billing?.status ?? "")) {
        await stripe.subscriptions.cancel(sub);
      }
      await prisma.organization.delete({ where: { id: e.id } });
      supprimees += 1;
    } else {
      await prisma.organizationSeat.deleteMany({ where: { id: { in: gratuits.map((s) => s.id) } } });
    }
  }
  console.log(
    appliquer
      ? `\n${sieges} siège(s) retiré(s), ${supprimees} équipe(s) supprimée(s).`
      : `\n${sieges} siège(s) gratuit(s) dans ${equipes.length} équipe(s). Rien n'a été modifié.`,
  );
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect().then(() => pool.end()));
