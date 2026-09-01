import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminView } from "@/components/views/AdminView";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/connexion?next=/admin");
  // Le rôle se change en base : UPDATE users SET role = 'ADMIN' WHERE email = …
  if (session.user.role !== "ADMIN") redirect("/chat");

  return <AdminView />;
}
