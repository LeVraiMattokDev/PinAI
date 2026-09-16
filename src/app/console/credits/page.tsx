import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Carte, ConsoleShell } from "@/components/console/ConsoleShell";
import { Recharge } from "@/components/console/Recharge";
import { RECHARGES } from "@/app/api/credits/checkout/route";
import { mouvementsDeCredits, soldeDeCredits } from "@/lib/credits";
import { c, f, line } from "@/lib/theme";
import { euros } from "@/lib/format";
import { FUSEAU } from "@/lib/dates";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Crédits",
  robots: { index: false, follow: false },
};

const LIBELLES = {
  ACHAT: "Recharge",
  USAGE: "Consommation",
  CADEAU: "Offert",
  AJUSTEMENT: "Correction",
} as const;

const dateCourte = new Intl.DateTimeFormat("fr-CH", {
  timeZone: FUSEAU,
  dateStyle: "medium",
  timeStyle: "short",
});

export default async function CreditsPage({
  searchParams,
}: {
  searchParams: Promise<{ paiement?: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/console/credits");

  const [solde, mouvements, { paiement }] = await Promise.all([
    soldeDeCredits(session.user.id),
    mouvementsDeCredits(session.user.id),
    searchParams,
  ]);

  return (
    <ConsoleShell
      active="credits"
      titre="Crédits"
      sous="L'API se paie d'avance, en euros. Vous rechargez quand vous voulez, et vous ne payez que ce que vous consommez."
    >
      {/* Le retour de Stripe ne prouve pas qu'un paiement a abouti : c'est le
          webhook qui crédite. D'où le « d'ici quelques secondes » plutôt
          qu'une confirmation ferme. */}
      {paiement === "ok" ? (
        <p
          role="status"
          style={{
            margin: "0 0 20px",
            padding: "13px 17px",
            background: c.greenBg,
            border: `1.5px solid ${c.greenText}`,
            borderRadius: 11,
          }}
        >
          Paiement reçu. Vos crédits apparaissent d&apos;ici quelques secondes — rechargez la page
          si le solde ci-dessous n&apos;a pas encore bougé.
        </p>
      ) : null}
      {paiement === "annule" ? (
        <p
          role="status"
          style={{
            margin: "0 0 20px",
            padding: "13px 17px",
            background: c.sand,
            border: `1.5px solid ${line(0.3)}`,
            borderRadius: 11,
            color: c.muted,
          }}
        >
          Paiement abandonné. Rien n&apos;a été débité.
        </p>
      ) : null}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
          gap: 14,
        }}
      >
        <Carte
          label="Solde"
          valeur={euros(solde)}
          note={
            solde <= 0 ? (
              <span style={{ color: c.red }}>L&apos;API ne répond plus sans crédits.</span>
            ) : (
              "sans date d'expiration"
            )
          }
        />
      </div>

      <section style={{ marginTop: 34 }}>
        <h2 style={{ margin: "0 0 14px", fontFamily: f.serif, fontWeight: 500, fontSize: 25 }}>
          Recharger
        </h2>
        <Recharge montants={RECHARGES} />
      </section>

      <section style={{ marginTop: 38 }}>
        <h2 style={{ margin: "0 0 14px", fontFamily: f.serif, fontWeight: 500, fontSize: 25 }}>
          Mouvements
        </h2>
        {mouvements.length === 0 ? (
          <p
            style={{
              margin: 0,
              padding: "18px 20px",
              background: c.sand,
              border: `1.5px solid ${line(0.25)}`,
              borderRadius: 12,
              color: c.muted,
            }}
          >
            Aucun mouvement pour l&apos;instant.
          </p>
        ) : (
          <div style={{ display: "grid", gap: 6 }}>
            {mouvements.map((m) => (
              <div
                key={m.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                  padding: "11px 16px",
                  background: c.card,
                  border: `1.5px solid ${line(0.28)}`,
                  borderRadius: 10,
                  fontSize: 14.5,
                }}
              >
                <span style={{ fontWeight: 600, minWidth: 110 }}>{LIBELLES[m.kind]}</span>
                <span style={{ color: c.muted, flex: 1, minWidth: 160 }}>{m.libelle}</span>
                <span style={{ fontFamily: f.mono, fontSize: 13, color: c.faint }}>
                  {dateCourte.format(m.createdAt)}
                </span>
                <strong
                  style={{
                    fontFamily: f.mono,
                    fontSize: 15,
                    color: m.montantMicros < 0 ? c.muted : c.greenText,
                    minWidth: 90,
                    textAlign: "right",
                  }}
                >
                  {m.montantMicros > 0 ? "+" : ""}
                  {euros(m.montantMicros)}
                </strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </ConsoleShell>
  );
}
