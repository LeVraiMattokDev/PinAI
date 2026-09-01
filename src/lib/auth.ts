import NextAuth, { type DefaultSession } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: "USER" | "ADMIN" } & DefaultSession["user"];
  }
}

/** Google n'est proposé que s'il est effectivement configuré. */
export const googleEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
);

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  // L'application tourne derrière un reverse proxy : l'en-tête Host reçu est
  // celui du proxy, pas celui du visiteur. Sans cette ligne, Auth.js refuse la
  // requête (« UntrustedHost ») et la connexion échoue en production alors
  // qu'elle marche en local. AUTH_URL fixe l'adresse publique de son côté.
  trustHost: true,
  // Obligatoire dès qu'on utilise un fournisseur « credentials » : les
  // sessions en base ne sont pas compatibles avec ce mode.
  session: { strategy: "jwt" },
  pages: { signIn: "/connexion" },
  providers: [
    ...(googleEnabled
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
    Credentials({
      name: "E-mail et mot de passe",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Mot de passe", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
        });
        if (!user?.passwordHash || user.blocked) return null;

        const ok = await bcrypt.compare(
          parsed.data.password,
          user.passwordHash
        );
        if (!ok) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      if (token.sub) {
        const record = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { role: true, name: true, image: true, blocked: true },
        });
        // Compte supprimé ou suspendu : le jeton est invalidé, la session
        // tombe au prochain appel sans attendre son expiration.
        if (!record || record.blocked) return null;
        token.role = record.role;
        token.name = record.name;
        token.picture = record.image;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = (token.role as "USER" | "ADMIN") ?? "USER";
      return session;
    },
  },
});

/** Session requise. Renvoie l'identifiant, ou null si personne n'est connecté. */
export async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}
