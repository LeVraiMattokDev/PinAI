import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireOrganizationRole } from "@/lib/organizations";
import { TeamDashboard } from "@/components/views/TeamDashboard";

export const dynamic = "force-dynamic";
export default async function OrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  const { id } = await params;
  if (!session?.user?.id) redirect(`/connexion?next=/teams/${id}`);
  try { await requireOrganizationRole(id, session.user.id); } catch { redirect("/teams"); }
  return <TeamDashboard organizationId={id} />;
}
