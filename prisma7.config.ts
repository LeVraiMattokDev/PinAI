// Configuration de la CLI Prisma. `dotenv/config` charge .env : la CLI, elle,
// ne le fait pas toute seule.
import "dotenv/config";
import { defineConfig } from "prisma/config";

const url = process.env["DATABASE_URL"];

// Sans cette vérification, Prisma répond « The datasource.url property is
// required in your Prisma config file », ce qui envoie chercher un problème
// dans ce fichier alors que la variable est simplement absente.
if (!url) {
  throw new Error(
    "DATABASE_URL est vide. Créez un .env à la racine du projet (copiez " +
      ".env.example) et renseignez-y la chaîne de connexion Postgres. " +
      "Le script scripts/install-debian.sh le fait pour vous."
  );
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: { url },
});
