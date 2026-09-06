import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { c, f } from "@/lib/theme";

export default async function LibraryPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/bibliotheque");
  const files = await prisma.projectFile.findMany({
    where: { project: { userId: session.user.id } },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, mimeType: true, truncated: true, updatedAt: true, project: { select: { id: true, name: true } } },
  });
  return <main style={{ maxWidth: 900, margin: "0 auto", padding: "42px 24px", color: c.ink }}>
    <Link href="/chat" style={{ color: c.accent }}>← Chat</Link>
    <h1 style={{ margin: "18px 0 6px", fontFamily: f.serif, fontSize: 40, fontWeight: 500 }}>Bibliothèque</h1>
    <p style={{ color: c.muted }}>Les fichiers de référence de vos projets, prêts à accompagner les nouvelles conversations.</p>
    <div style={{ display: "grid", gap: 10, marginTop: 26 }}>{files.map((file) => <Link key={file.id} href={`/projets/${file.project.id}`} style={{ display: "flex", gap: 12, alignItems: "center", padding: "12px 14px", color: c.ink, background: c.card, border: `1.5px solid ${c.ink}`, borderRadius: 10 }}><span style={{ fontFamily: f.mono, fontSize: 12 }}>FILE</span><span style={{ flex: 1 }}>{file.name}{file.truncated ? " · extrait raccourci" : ""}</span><span style={{ color: c.faint, fontSize: 13 }}>{file.project.name}</span></Link>)}{files.length === 0 ? <p style={{ color: c.faint }}>Ajoutez un fichier à un projet pour le retrouver ici.</p> : null}</div>
  </main>;
}
