import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Carte, ConsoleShell } from "@/components/console/ConsoleShell";
import { depenseParJour, usageParAssistant } from "@/lib/console";
import { c, f, line } from "@/lib/theme";
import { euros, nombre } from "@/lib/format";
import { ChoixPeriode } from "@/components/console/ChoixPeriode";
import { textesServeur } from "@/lib/langue";
import { T_CONSOLE } from "@/lib/textes/console";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = (await textesServeur(T_CONSOLE)).utilisation;
  return { title: t.meta, robots: { index: false, follow: false } };
}

/** Les fenêtres proposées ; toute autre valeur de l'adresse retombe sur 30. */
const FENETRES = [7, 30, 90];

export default async function UtilisationPage({ searchParams }: { searchParams: Promise<{ jours?: string }> }) {
  const demande = Number((await searchParams).jours);
  const jours = FENETRES.includes(demande) ? demande : 30;
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/console/utilisation");

  const tout = await textesServeur(T_CONSOLE);
  const t = tout.utilisation;
  const [assistants, parJour] = await Promise.all([
    usageParAssistant(session.user.id, jours),
    depenseParJour(session.user.id, jours),
  ]);

  const total = assistants.reduce((somme, a) => somme + a.prixMicros, 0);
  const appels = assistants.reduce((somme, a) => somme + a.appels, 0);
  const lus = assistants.reduce((somme, a) => somme + a.jetonsEntree, 0);
  const ecrits = assistants.reduce((somme, a) => somme + a.jetonsSortie, 0);

  return (
    <ConsoleShell
      active="utilisation"
      titre={t.titre}
      sous={t.sous}
    >
      <div style={{ marginBottom: 16 }}>
        <ChoixPeriode jours={jours} />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 14,
        }}
      >
        <Carte label={t.depense} valeur={euros(total)} note={t.surJours(jours)} />
        <Carte label={t.appels} valeur={nombre(appels)} />
        <Carte
          label={t.lus}
          valeur={nombre(lus)}
          note={t.lusNote}
        />
        <Carte
          label={t.ecrits}
          valeur={nombre(ecrits)}
          note={t.ecritsNote}
        />
      </div>

      <section style={{ marginTop: 34 }}>
        <h2 style={{ margin: "0 0 14px", fontFamily: f.titre, fontWeight: 500, fontSize: 25 }}>
          {t.detail}
        </h2>
        {assistants.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: "18px 20px",
              background: c.sand,
              border: `1px solid ${line(0.25)}`,
              borderRadius: 12,
              color: c.muted,
            }}
          >
            {t.aucunAppel(jours)}
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {assistants.map((a) => (
              <article
                key={a.nom}
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.6fr 1fr 1fr 1fr",
                  gap: 12,
                  alignItems: "center",
                  padding: "14px 18px",
                  background: c.card,
                  border: `1px solid ${line(0.35)}`,
                  borderRadius: 11,
                  fontSize: 14.5,
                }}
              >
                <strong style={{ fontWeight: 600 }}>{a.nom}</strong>
                <span style={{ color: c.muted }}>
                  {tout.appels(nombre(a.appels), a.appels)}
                </span>
                <span style={{ fontFamily: f.mono, fontSize: 13, color: c.muted }}>
                  {nombre(a.jetonsEntree)} / {nombre(a.jetonsSortie)}
                </span>
                <strong style={{ fontFamily: f.mono, fontSize: 15, textAlign: "right" }}>
                  {euros(a.prixMicros)}
                </strong>
              </article>
            ))}
          </div>
        )}
      </section>

      {parJour.length > 0 ? (
        <section style={{ marginTop: 34 }}>
          <h2 style={{ margin: "0 0 14px", fontFamily: f.titre, fontWeight: 500, fontSize: 25 }}>
            {t.jourParJour}
          </h2>
          <div style={{ display: "grid", gap: 4 }}>
            {[...parJour].reverse().map((j) => (
              <div
                key={j.jour}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "8px 14px",
                  background: c.card,
                  border: `1px solid ${line(0.25)}`,
                  borderRadius: 9,
                  fontSize: 14,
                }}
              >
                <span style={{ fontFamily: f.mono, color: c.muted }}>{j.jour}</span>
                <strong style={{ marginLeft: "auto", fontFamily: f.mono }}>
                  {euros(j.prixMicros)}
                </strong>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </ConsoleShell>
  );
}
