import { NavBar, type NavLink } from "@/components/site/NavBar";
import { auth } from "@/lib/auth";

const LINKS = [
  { key: "produit", label: "Produit", href: "/produit" },
  { key: "pinbot", label: "PinBot", href: "/pinbot" },
  { key: "pincode", label: "PinCode", href: "/pincode" },
  { key: "assistants", label: "Assistants", href: "/assistants" },
  { key: "teams", label: "Teams", href: "/teams" },
  { key: "tarifs", label: "Tarifs", href: "/tarifs" },
  { key: "blog", label: "Blog", href: "/blog" },
  { key: "changelog", label: "Mises à jour", href: "/changelog" },
] as const satisfies readonly NavLink[];

export type NavKey = (typeof LINKS)[number]["key"] | "documentation" | "app" | "";

/** Enveloppe serveur : lit la session, la barre elle-même est côté client. */
export async function Nav({ active = "" }: { active?: NavKey }) {
  const session = await auth();

  return (
    <NavBar
      links={[...LINKS]}
      active={active}
      user={
        session?.user?.id
          ? {
              name: session.user.name ?? null,
              email: session.user.email ?? "",
            }
          : null
      }
    />
  );
}
