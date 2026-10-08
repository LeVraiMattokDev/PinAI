import type { Metadata } from "next";
import Link from "next/link";
import { SiteShell } from "@/components/site/SiteShell";
import { Mascotte } from "@/components/ui/Mascotte";
import { langue } from "@/lib/langue";
import { T_SITE } from "@/lib/textes/site";
import { c, f, line } from "@/lib/theme";

/**
 * Page 404 du site.
 *
 * Sans ce fichier, une adresse inconnue tombait sur l'écran technique de
 * Next.js — « 404: This page could not be found. » — en anglais, sans
 * en-tête, sans navigation et sans marque, sur un site par ailleurs
 * intégralement francophone. Le visiteur n'avait aucun chemin de retour.
 *
 * Ce même fichier sert aussi les `notFound()` déclenchés par les pages
 * d'article et de documentation.
 */
// Sans adresse canonique : `/404` n'existe pas, et une page introuvable
// ne doit désigner aucune adresse de référence.
export async function generateMetadata(): Promise<Metadata> {
  const t = T_SITE[await langue()].introuvable;
  return { title: t.titreMeta, description: t.descriptionMeta, robots: { index: false } };
}

export default async function NotFound() {
  // Les pistes sont les endroits où l'on atterrit le plus souvent après
  // s'être perdu.
  const t = T_SITE[await langue()].introuvable;
  return (
    <SiteShell>
      <main
        style={{
          maxWidth: 780,
          margin: "0 auto",
          padding: "90px 40px 110px",
        }}
      >
        <Mascotte pose="cherche" taille={104} libelle={t.mascotte} />
        <span style={{ display: "block", marginTop: 18, fontFamily: f.mono, fontSize: 12.5, color: c.faint }}>
          {t.code}
        </span>
        <h1
          style={{
            margin: "12px 0 0",
            fontFamily: f.affiche,
            fontSize: 50,
            fontWeight: 500,
            lineHeight: 1.1,
          }}
        >
          {t.titre}
        </h1>
        <p style={{ margin: "16px 0 0", color: c.muted, maxWidth: "58ch" }}>
          {t.texte}
        </p>

        <ul
          style={{
            display: "grid",
            gap: 10,
            margin: "34px 0 0",
            padding: 0,
            listStyle: "none",
          }}
        >
          {t.pistes.map((piste) => (
            <li key={piste.href}>
              <Link
                href={piste.href}
                style={{
                  display: "block",
                  padding: "14px 16px",
                  background: c.card,
                  border: `1px solid ${line(0.35)}`,
                  borderRadius: 11,
                }}
              >
                <strong style={{ fontWeight: 600 }}>{piste.label}</strong>
                <span
                  style={{
                    display: "block",
                    marginTop: 2,
                    fontSize: 13.5,
                    color: c.muted,
                  }}
                >
                  {piste.detail}
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p style={{ margin: "30px 0 0", fontSize: 14, color: c.muted }}>
          {t.erreurNous}{" "}
          <Link href="/contact" style={{ color: c.accentDeep, textDecoration: "underline" }}>
            {t.signaler}
          </Link>
          .
        </p>
      </main>
    </SiteShell>
  );
}
