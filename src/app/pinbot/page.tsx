import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { resolveUserEntitlement } from "@/lib/entitlement";
import { availablePersonas } from "@/lib/personas";
import { prisma } from "@/lib/prisma";
import { aAccesPinBot, aUnOrdinateur } from "@/lib/pinbot/acces-rules";
import { etatInitial, pinbotDe } from "@/lib/pinbot/journal";
import { PinBotView } from "@/components/pinbot/PinBotView";
import { LogoMark } from "@/components/ui/Logo";
import { c, f } from "@/lib/theme";

export const metadata: Metadata = { title: "PinBot", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function PinBotPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/pinbot");
  const userId = session.user.id;
  const droits = await resolveUserEntitlement(userId);

  if (!aAccesPinBot(droits.plan)) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: 24,
          background: c.paper,
          color: c.ink,
          fontFamily: f.sans,
        }}
      >
        <section style={{ maxWidth: 560, display: "flex", flexDirection: "column", gap: 18, alignItems: "flex-start" }}>
          <LogoMark size={40} />
          <h1 style={{ margin: 0, fontSize: 40, fontWeight: 600, letterSpacing: "-0.025em", lineHeight: 1.1 }}>
            PinBot travaille pendant que vous faites autre chose.
          </h1>
          <p style={{ margin: 0, fontSize: 17, lineHeight: 1.6, color: c.muted }}>
            Un agent toujours en ligne : il mène une tâche jusqu&apos;au bout, la poursuit onglet
            fermé, revient à heure fixe pour vos routines, et s&apos;arrête pour vous demander avant
            d&apos;envoyer, de payer ou de publier quoi que ce soit. Il n&apos;est pas compris dans
            votre forfait actuel.
          </p>
          <div style={{ display: "flex", gap: 10 }}>
            <Link
              href="/tarifs"
              style={{ padding: "11px 20px", borderRadius: 999, background: c.accentDeep, color: c.card, fontWeight: 600 }}
            >
              Voir les forfaits
            </Link>
            <Link href="/chat" style={{ padding: "11px 20px", borderRadius: 999, border: `1px solid ${c.edge}`, color: c.ink }}>
              Retour au chat
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const pinbot = await pinbotDe(userId);
  const [etat, routines, notes, personas] = await Promise.all([
    etatInitial(pinbot.id),
    prisma.pinBotRoutine.findMany({
      where: { pinbotId: pinbot.id },
      orderBy: [{ active: "desc" }, { prochaineExecution: "asc" }],
    }),
    prisma.pinBotNote.findMany({ where: { pinbotId: pinbot.id }, orderBy: { createdAt: "asc" } }),
    availablePersonas(droits.planId),
  ]);

  // Les dates traversent la frontière vers le composant client en chaînes ISO.
  const iso = (d: Date | null) => (d ? d.toISOString() : null);
  return (
    <PinBotView
      pinbot={{ id: pinbot.id, nom: pinbot.nom, consignes: pinbot.consignes, personaId: pinbot.personaId }}
      utilisateur={{ nom: session.user.name ?? null, email: session.user.email ?? "" }}
      ordinateurInclus={aUnOrdinateur(droits.plan)}
      messages={etat.messages.map((m) => ({ id: m.id, role: m.role, contenu: m.contenu, createdAt: m.createdAt.toISOString() }))}
      evenements={etat.evenements.map((e) => ({
        seq: e.seq,
        type: e.type,
        donnees: e.donnees as Record<string, unknown>,
        tacheId: e.tacheId,
        createdAt: e.createdAt.toISOString(),
      }))}
      dernierSeq={pinbot.prochainSeq - 1}
      tache={etat.tache ? { id: etat.tache.id, statut: etat.tache.statut, declencheur: etat.tache.declencheur } : null}
      accords={etat.accords.map((a) => ({ id: a.id, outil: a.outil, motif: a.motif }))}
      routines={routines.map((r) => ({
        id: r.id,
        nom: r.nom,
        consigne: r.consigne,
        crons: r.crons,
        active: r.active,
        prochaineExecution: iso(r.prochaineExecution),
        derniereExecution: iso(r.derniereExecution),
      }))}
      notes={notes.map((n) => ({ id: n.id, contenu: n.contenu }))}
      assistants={personas.map((p) => ({ id: p.id, nom: p.name }))}
    />
  );
}
