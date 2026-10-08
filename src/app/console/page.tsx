import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Carte, ConsoleShell } from "@/components/console/ConsoleShell";
import { Compteur } from "@/components/ui/anim";
import { etatDeLaConsole } from "@/lib/console";
import { OffreBienvenue } from "@/components/console/OffreBienvenue";
import { offreDejaPrise, offreDeCredits } from "@/lib/offre-credits";
import { c, f, line } from "@/lib/theme";
import { euros, nombre } from "@/lib/format";
import { textesServeur } from "@/lib/langue";
import { T_CONSOLE } from "@/lib/textes/console";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Console",
  // La console n'a rien à faire dans un résultat de recherche : elle demande
  // une session et ne montre que des données personnelles.
  robots: { index: false, follow: false },
};

export default async function ConsolePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/console");
  const tout = await textesServeur(T_CONSOLE);
  const t = tout.apercu;
  const [etat, offre, dejaPrise] = await Promise.all([
    etatDeLaConsole(session.user.id),
    offreDeCredits(),
    offreDejaPrise(session.user.id),
  ]);
  // La décision est prise ici : le navigateur ne reçoit la fenêtre que s'il y
  // a réellement quelque chose à prendre.
  const montreOffre = offre.active && !dejaPrise;

  const maxJour = Math.max(1, ...etat.jours.map((j) => j.prixMicros));

  return (
    <ConsoleShell
      active="apercu"
      titre={t.titre}
      sous={t.sous}
    >
      {montreOffre ? (
        <OffreBienvenue
          titre={offre.titre}
          texte={offre.texte.replaceAll("{montant}", euros(offre.micros))}
          bouton={offre.bouton}
        />
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 14,
        }}
      >
        <Carte
          label={t.restants}
          valeur={<Compteur valeur={etat.soldeMicros} format="euros" />}
          note={
            etat.soldeMicros <= 0 ? (
              <span style={{ color: c.red }}>{t.coupee}</span>
            ) : (
              <Link href="/console/credits" style={{ color: c.accentDeep }}>
                {t.ajouter}
              </Link>
            )
          }
        />
        <Carte
          label={t.depense30}
          valeur={<Compteur valeur={etat.depense30} format="euros" />}
          note={tout.appels(nombre(etat.appels30), etat.appels30)}
        />
        <Carte
          label={t.coutMoyen}
          valeur={
            <Compteur
              valeur={etat.appels30 ? Math.round(etat.depense30 / etat.appels30) : 0}
              format="euros"
            />
          }
          note={t.memePeriode}
        />
      </div>

      {etat.jours.length > 0 ? (
        <section style={{ marginTop: 34 }}>
          <h2 style={{ margin: "0 0 14px", fontFamily: f.titre, fontWeight: 500, fontSize: 25 }}>
            {t.parJour}
          </h2>
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: 3,
              height: 120,
              padding: 14,
              background: c.card,
              border: `1px solid ${c.edge}`,
              borderRadius: 14,
            }}
          >
            {etat.jours.map((j) => (
              <div
                key={j.jour}
                title={`${j.jour} · ${euros(j.prixMicros)}`}
                style={{
                  flex: 1,
                  minWidth: 4,
                  height: `${Math.max(2, (j.prixMicros / maxJour) * 100)}%`,
                  background: c.accentDeep,
                  border: `1px solid ${c.edge}`,
                  borderRadius: 3,
                }}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section style={{ marginTop: 34 }}>
        <h2 style={{ margin: "0 0 14px", fontFamily: f.titre, fontWeight: 500, fontSize: 25 }}>
          {t.parAssistant}
        </h2>
        {etat.assistants.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: "18px 20px",
              background: c.sand,
              border: `1px solid ${line(0.25)}`,
              borderRadius: 12,
              color: c.muted,
              textWrap: "pretty",
            }}
          >
            {t.aucunAppel}{" "}
            <Link href="/console/cles" style={{ color: c.accentDeep }}>
              {t.creezCle}
            </Link>{" "}
            {t.premierMessage}{" "}
            <Link href="/console/modeles" style={{ color: c.accentDeep }}>
              {t.tarifs}
            </Link>{" "}
            {t.publics}
          </p>
        ) : (
          <div style={{ display: "grid", gap: 8 }}>
            {etat.assistants.map((a) => (
              <article
                key={a.nom}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  padding: "14px 18px",
                  background: c.card,
                  border: `1px solid ${line(0.35)}`,
                  borderRadius: 11,
                }}
              >
                <div style={{ flex: 1, minWidth: 180 }}>
                  <strong style={{ fontWeight: 600 }}>{a.nom}</strong>
                  <span
                    style={{
                      display: "block",
                      marginTop: 3,
                      fontFamily: f.mono,
                      fontSize: 13,
                      color: c.muted,
                    }}
                  >
                    {t.jetons(nombre(a.jetonsEntree), nombre(a.jetonsSortie))}
                  </span>
                </div>
                <span style={{ fontSize: 14, color: c.faint }}>
                  {tout.appels(nombre(a.appels), a.appels)}
                </span>
                <strong style={{ fontFamily: f.mono, fontSize: 15 }}>{euros(a.prixMicros)}</strong>
              </article>
            ))}
          </div>
        )}
      </section>
    </ConsoleShell>
  );
}
