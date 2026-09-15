import { requireAdmin } from "@/lib/admin";
import { etatDuDeploiement, versionsPinCode } from "@/lib/admin/version";

/**
 * Ce qui tourne, et ce que le parc utilise.
 *
 * Lu à la demande plutôt que servi avec la page : ces chiffres n'intéressent
 * qu'au moment d'une mise en ligne, et les faire calculer à chaque ouverture
 * de la console coûterait une lecture de `_prisma_migrations` pour rien.
 */
export async function GET() {
  const guard = await requireAdmin();
  if (guard.error) return guard.error;

  const [deploiement, pincode] = await Promise.all([
    etatDuDeploiement(),
    versionsPinCode(),
  ]);

  return Response.json(
    { deploiement, pincode },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
