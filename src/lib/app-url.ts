import "server-only";

/**
 * Adresse publique de l'application, telle qu'elle doit apparaître dans les
 * liens envoyés par e-mail et dans les retours de paiement.
 *
 * `AUTH_URL` passe devant, et ce n'est pas un détail : Next remplace
 * `process.env.NEXT_PUBLIC_*` par sa valeur au moment de la compilation, y
 * compris dans le code serveur. Une adresse changée dans le `.env` puis un
 * simple `pm2 restart` laissait donc partir des liens vers l'ancien domaine,
 * sans que rien ne le signale, jusqu'à la reconstruction suivante.
 *
 * `AUTH_URL`, lui, est lu à chaque démarrage. L'installeur écrit les deux sur
 * le même domaine ; `NEXT_PUBLIC_APP_URL` ne sert donc plus que de filet pour
 * une installation qui ne l'aurait pas.
 */
export function appUrl() {
  return (
    process.env.AUTH_URL ??
    process.env.NEXT_PUBLIC_APP_URL ??
    "http://localhost:3000"
  ).replace(/\/$/, "");
}
