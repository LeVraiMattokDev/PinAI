/**
 * Donne le rôle administrateur à un compte existant.
 *
 *   npm run admin:grant -- vous@exemple.ch
 *
 * Ajoutez --revoke pour le retirer.
 */
import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const args = process.argv.slice(2);
  const revoke = args.includes("--revoke");
  const email = args.find((a) => !a.startsWith("--"))?.toLowerCase();

  if (!email) {
    console.error("Usage : npm run admin:grant -- vous@exemple.ch [--revoke]");
    process.exitCode = 1;
    return;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`Aucun compte avec l'adresse ${email}.`);
    process.exitCode = 1;
    return;
  }

  if (revoke) {
    const admins = await prisma.user.count({ where: { role: "ADMIN" } });
    if (admins <= 1 && user.role === "ADMIN") {
      console.error("C'est le dernier administrateur : promouvez quelqu'un d'abord.");
      process.exitCode = 1;
      return;
    }
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { role: revoke ? "USER" : "ADMIN" },
  });
  console.log(`${email} est maintenant ${revoke ? "utilisateur" : "administrateur"}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
