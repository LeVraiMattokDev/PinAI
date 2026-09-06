import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { Answer } from "@/components/chat/Answer";
import { c, f } from "@/lib/theme";

export default async function SharedArtifact({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const share = await prisma.artifactShare.findFirst({ where: { token, revokedAt: null }, include: { artifact: true } });
  if (!share) notFound();
  const artifact = share.artifact;
  return <main style={{ maxWidth: 920, margin: "0 auto", padding: "42px 24px", color: c.ink }}><span style={{ color: c.faint, fontSize: 13 }}>Artifact partagé en lecture seule</span><h1 style={{ fontFamily: f.serif, fontSize: 38, fontWeight: 500 }}>{artifact.title}</h1>{artifact.kind === "html" ? <iframe title={artifact.title} sandbox="" srcDoc={artifact.content} style={{ width: "100%", minHeight: "70vh", border: `2px solid ${c.ink}`, borderRadius: 12 }} /> : artifact.kind === "markdown" ? <Answer text={artifact.content} /> : <pre style={{ whiteSpace: "pre-wrap", padding: 16, background: c.card, border: `2px solid ${c.ink}`, borderRadius: 12, fontFamily: artifact.kind === "code" ? f.mono : "inherit" }}>{artifact.content}</pre>}</main>;
}
