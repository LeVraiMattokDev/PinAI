import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { ConsoleShell } from "@/components/console/ConsoleShell";
import { assistantsDeLAPI } from "@/lib/console";
import { eurosParMillion } from "@/lib/credits-rules";
import { c, f, line } from "@/lib/theme";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Modèles",
  robots: { index: false, follow: false },
};

/** « 0,75 € » sans zéro inutile, pour une colonne de tarifs. */
function tarif(micros: number) {
  return `${eurosParMillion(micros).toFixed(2).replace(".", ",")} €`;
}

export default async function ModelesPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/console/modeles");
  const assistants = await assistantsDeLAPI();

  return (
    <ConsoleShell
      active="modeles"
      titre="Modèles"
      sous="Les assistants ouverts à l'API, et ce qu'ils coûtent. Les prix s'entendent par million de jetons, hors taxes. Le modèle qui tourne derrière chacun reste chez nous — c'est l'assistant que vous appelez, pas un fournisseur."
    >
      {assistants.length === 0 ? (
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
          Aucun assistant n&apos;est encore ouvert à l&apos;API.
        </p>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {/* En-tête de colonnes : la grille se lit comme un tableau de prix,
              parce que c'est de cette façon qu'on compare des tarifs. */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "2fr 1fr 1fr",
              gap: 12,
              padding: "0 18px",
              fontFamily: f.mono,
              fontSize: 11.5,
              letterSpacing: "0.07em",
              textTransform: "uppercase",
              color: c.faint,
            }}
          >
            <span>Assistant</span>
            <span>Entrée / M</span>
            <span>Sortie / M</span>
          </div>

          {assistants.map((a) => (
            <article
              key={a.slug}
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 1fr 1fr",
                gap: 12,
                alignItems: "center",
                padding: "16px 18px",
                background: c.card,
                border: `1.5px solid ${line(0.35)}`,
                borderRadius: 12,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <strong style={{ fontFamily: f.serif, fontSize: 19, fontWeight: 500 }}>
                  {a.nom}
                </strong>
                {a.description ? (
                  <p style={{ margin: "4px 0 0", fontSize: 14.5, color: c.muted, textWrap: "pretty" }}>
                    {a.description}
                  </p>
                ) : null}
                <code
                  style={{
                    display: "inline-block",
                    marginTop: 7,
                    padding: "2px 7px",
                    background: c.sand,
                    border: `1px solid ${line(0.25)}`,
                    borderRadius: 6,
                    fontFamily: f.mono,
                    fontSize: 12.5,
                    color: c.muted,
                  }}
                >
                  {a.slug}
                </code>
              </div>
              <span style={{ fontFamily: f.mono, fontSize: 16 }}>{tarif(a.prixEntreeMicros)}</span>
              <span style={{ fontFamily: f.mono, fontSize: 16 }}>{tarif(a.prixSortieMicros)}</span>
            </article>
          ))}
        </div>
      )}

      <p
        style={{
          margin: "24px 0 0",
          padding: "14px 18px",
          background: c.sand,
          border: `1.5px solid ${line(0.2)}`,
          borderRadius: 12,
          fontSize: 15,
          color: c.muted,
          maxWidth: "74ch",
          textWrap: "pretty",
        }}
      >
        Le nom en gris sous chaque assistant est celui à passer dans{" "}
        <code style={{ fontFamily: f.mono }}>assistant_id</code>. Un appel qui n&apos;en indique
        aucun part sur l&apos;assistant par défaut de votre compte.
      </p>
    </ConsoleShell>
  );
}
