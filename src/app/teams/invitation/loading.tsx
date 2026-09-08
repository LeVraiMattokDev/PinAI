import { c, f } from "@/lib/theme";

/**
 * Cette frontière de chargement fournit le Suspense requis par la lecture du
 * paramètre d'invitation côté client, sans afficher une page vide pendant
 * l'hydratation.
 */
export default function LoadingInvitation() {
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
      <section
        aria-busy="true"
        aria-live="polite"
        style={{
          maxWidth: 470,
          padding: 28,
          background: c.card,
          border: `2px solid ${c.ink}`,
          borderRadius: 16,
          boxShadow: `5px 5px 0 ${c.ink}`,
        }}
      >
        Préparation de l&apos;invitation…
      </section>
    </main>
  );
}
