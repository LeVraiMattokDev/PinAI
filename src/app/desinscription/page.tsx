import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/views/AuthShell";
import { verifierDesinscription } from "@/lib/desinscription";
import { prisma } from "@/lib/prisma";
import { c } from "@/lib/theme";

export const metadata: Metadata = { title: "Désinscription" };
export const dynamic = "force-dynamic";

/**
 * Désinscription des annonces, en un clic depuis un e-mail.
 *
 * Pas de connexion demandée : quelqu'un qui ne veut plus d'annonces n'a pas à
 * retrouver son mot de passe pour le dire. Le lien signé ne permet que ça, et
 * la coupure ne touche pas les messages liés au compte, qui ne sont pas des
 * annonces.
 */
export default async function DesinscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; s?: string }>;
}) {
  const { u, s } = await searchParams;

  const valide = Boolean(u && s && verifierDesinscription(u, s));
  if (valide && u) {
    await prisma.userSettings.upsert({
      where: { userId: u },
      create: { userId: u, emailNews: false },
      update: { emailNews: false },
    });
  }

  return (
    <AuthShell
      title={valide ? "C'est noté" : "Lien non valable"}
      intro={
        valide
          ? "Vous ne recevrez plus d'annonces. Les messages liés à votre compte, comme la réinitialisation du mot de passe, continuent de partir."
          : "Ce lien est incomplet ou périmé. Vous pouvez couper les annonces depuis vos paramètres."
      }
    >
      <Link
        href="/parametres"
        style={{
          alignSelf: "flex-start",
          padding: "11px 18px",
          background: c.accentDeep,
          color: c.card,
          border: `1px solid ${c.edge}`,
          borderRadius: 10,
          fontSize: 14,
          fontWeight: 600,
        }}
      >
        Ouvrir mes paramètres
      </Link>
    </AuthShell>
  );
}
