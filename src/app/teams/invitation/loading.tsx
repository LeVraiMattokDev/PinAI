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
          border: `1px solid ${c.edge}`,
          borderRadius: 16,
          boxShadow: c.ombre,
        }}
      >
        Préparation de l&apos;invitation…
      </section>
    </main>
  );
}
