import { Footer } from "@/components/site/Footer";
import { Nav, type NavKey } from "@/components/site/Nav";
import { c, f } from "@/lib/theme";

/** Enveloppe commune aux pages du site vitrine : nav collante + contenu + pied de page. */
export async function SiteShell({
  active = "",
  children,
}: {
  active?: NavKey;
  children: React.ReactNode;
}) {
  return (
    <div
      className="site-page"
      style={{
        background: c.paper,
        color: c.ink,
        fontFamily: f.sans,
        fontSize: 18,
        lineHeight: 1.6,
        minHeight: "100vh",
      }}
    >
      <Nav active={active} />
      {children}
      <Footer />
    </div>
  );
}
