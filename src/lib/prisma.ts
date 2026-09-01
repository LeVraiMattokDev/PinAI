import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Client Prisma partagé. En développement, Next recharge les modules à chaud :
 * sans ce cache global on ouvrirait un pool de connexions par rechargement.
 */
const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pool: Pool | undefined;
};

/**
 * Le pool est construit explicitement plutôt que déduit de l'URL : les
 * paramètres de pooling qu'on écrit parfois dans une URL Prisma
 * (`connection_limit`, `pool_timeout`…) ne sont pas lus par le pilote `pg`.
 * Les régler ici les rend visibles et ajustables selon l'hébergement — une
 * base serverless veut peu de connexions longues, un serveur dédié l'inverse.
 */
function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL n'est pas défini. Copiez .env.example vers .env et renseignez votre base Postgres."
    );
  }
  return new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 10),
    idleTimeoutMillis: Number(process.env.DATABASE_POOL_IDLE_MS ?? 10_000),
    connectionTimeoutMillis: Number(
      process.env.DATABASE_POOL_CONNECT_MS ?? 10_000
    ),
  });
}

const pool = globalForPrisma.pool ?? createPool();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg(pool),
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.pool = pool;
}
