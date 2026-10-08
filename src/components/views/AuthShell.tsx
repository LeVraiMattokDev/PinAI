import Link from "next/link";
import { c, f } from "@/lib/theme";
import { LogoMark } from "@/components/ui/Logo";
import { textesServeur } from "@/lib/langue";
import { T_ACCES } from "@/lib/textes/acces";

/** Cadre commun aux écrans d'authentification secondaires. */
export async function AuthShell({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  const t = await textesServeur(T_ACCES);
  return (
    <div
      className="auth-shell"
      style={{
        minHeight: "100vh",
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "40px 24px",
        gap: 24,
      }}
    >
      <Link href="/" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <LogoMark size={34} />
        <span style={{ fontFamily: f.titre, fontSize: 22 }}>PinAI</span>
      </Link>

      <div
        className="auth-card"
        style={{
          width: "100%",
          maxWidth: 420,
          display: "flex",
          flexDirection: "column",
          gap: 18,
          padding: "30px 32px",
          background: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 18,
          boxShadow: c.ombre,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <h1
            style={{
              margin: 0,
              fontFamily: f.titre,
              fontWeight: 500,
              fontSize: 30,
              lineHeight: 1.15,
            }}
          >
            {title}
          </h1>
          {intro ? (
            <p
              style={{
                margin: 0,
                fontSize: 15,
                color: c.muted,
                textWrap: "pretty",
              }}
            >
              {intro}
            </p>
          ) : null}
        </div>
        {children}
      </div>

      <Link href="/connexion" style={{ fontSize: 13.5, color: c.faint }}>
        {t.retourConnexion}
      </Link>
    </div>
  );
}
