import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth";
import { captchaValide } from "@/lib/captcha";
import { rateLimit } from "@/lib/ratelimit";
import { dechiffrerSecret } from "@/lib/totp";
import { utiliserCodeSecours, verifierCode } from "@/lib/totp-rules";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ouvrirAppareil, toucherAppareil } from "@/lib/appareils";
import { journal } from "@/lib/journal";
import { sendNouvelleConnexion } from "@/lib/mail";
import { prisma } from "@/lib/prisma";
import { langue } from "@/lib/langue";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: "USER" | "ADMIN";
      /** Appareil d'où vient la session. Nul pour un jeton d'avant. */
      deviceId: string | null;
    } & DefaultSession["user"];
  }
}

/**
 * Ouvre l'appareil de cette connexion, et prévient si on ne le connaît pas.
 *
 * L'e-mail part sans qu'on l'attende : une boîte SMTP qui traîne ne doit pas
 * retarder une connexion, et un envoi en échec ne doit pas l'empêcher. Une
 * panne d'appareil non plus — la connexion aboutit alors sans identifiant
 * d'appareil, ce que le contrôle plus bas sait lire.
 */
async function ouvrirAppareilEtPrevenir(
  userId: string,
): Promise<string | undefined> {
  try {
    const appareil = await ouvrirAppareil(userId);

    if (appareil.nouveau) {
      const compte = await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (compte?.email) {
        void sendNouvelleConnexion(compte.email, {
          label: appareil.label,
          ip: appareil.ip,
          quand: new Date(),
        }).catch((erreur) =>
          journal.erreur("Alerte de connexion non envoyée", erreur),
        );
      }
    }

    return appareil.id;
  } catch (erreur) {
    journal.erreur("Appareil non enregistré à la connexion", erreur);
    return undefined;
  }
}

/** Google n'est proposé que s'il est effectivement configuré. */
export const googleEnabled = Boolean(
  process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
);

/** Distingue un captcha refusé d'un mauvais mot de passe, côté formulaire. */
class CaptchaRefuse extends CredentialsSignin {
  code = "captcha";
}

/** Mot de passe juste, code d'application attendu : le formulaire passe à l'étape du code. */
class CodeRequis extends CredentialsSignin {
  code = "2fa";
}

class CodeFaux extends CredentialsSignin {
  code = "2fa-faux";
}

const credentialsSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  events: {
    // Un compte ouvert par Google ne passe pas par /api/register : il prend
    // la langue de la visite, pour que ses e-mails partent dans la bonne.
    async createUser({ user }) {
      if (!user.id) return;
      try {
        await prisma.user.update({ where: { id: user.id }, data: { langue: await langue() } });
      } catch (erreur) {
        journal.erreur("Langue du compte non enregistrée", erreur);
      }
    },
  },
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
        captcha: { type: "hidden" },
        otp: { type: "text" },
      },
      async authorize(raw) {
        // Avant le mot de passe : sans quoi le captcha n'empêcherait pas
        // d'essayer des mots de passe en série, seulement de réussir.
        if (!captchaValide(raw?.captcha)) throw new CaptchaRefuse();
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

        // Le second facteur, après le mot de passe : demandé seulement à qui
        // l'a activé, et un code TOTP comme un code de secours ne sert qu'une fois.
        if (user.totpActif && user.totpSecret) {
          const otp = typeof raw?.otp === "string" ? raw.otp.trim() : "";
          if (!otp) throw new CodeRequis();
          if (!rateLimit(`2fa-connexion:${user.id}`, 10, 10 * 60 * 1000).ok) throw new CodeFaux();
          const v = verifierCode(dechiffrerSecret(user.totpSecret), otp, Date.now(), user.totpDernierPas);
          if (v.ok) {
            await prisma.user.update({ where: { id: user.id }, data: { totpDernierPas: v.pas } });
          } else {
            const reste = utiliserCodeSecours(user.totpCodesSecours, otp);
            if (!reste) throw new CodeFaux();
            await prisma.user.update({ where: { id: user.id }, data: { totpCodesSecours: reste } });
          }
        }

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
      if (user?.id) {
        token.sub = user.id;
        // Une connexion ouvre un appareil. Le jeton en porte l'identifiant :
        // c'est par lui qu'une session se ferme à distance, alors qu'un jeton
        // signé, seul, vaut jusqu'à son expiration quoi qu'on fasse.
        token.did = await ouvrirAppareilEtPrevenir(user.id);
      }

      if (token.sub) {
        const did = typeof token.did === "string" ? token.did : null;
        const record = await prisma.user.findUnique({
          where: { id: token.sub },
          select: {
            role: true,
            name: true,
            image: true,
            blocked: true,
            // Un identifiant vide ne correspond à rien : la liste revient
            // simplement vide, et le contrôle ci-dessous est sauté.
            devices: {
              where: { id: did ?? "" },
              select: { id: true, lastSeenAt: true, revokedAt: true },
            },
          },
        });
        // Compte supprimé ou suspendu : le jeton est invalidé, la session
        // tombe au prochain appel sans attendre son expiration.
        if (!record || record.blocked) return null;

        // Session fermée depuis les réglages, ici ou ailleurs. Les jetons
        // émis avant l'arrivée des appareils n'en portent pas : ils restent
        // valables, plutôt que de déconnecter tout le monde d'un déploiement.
        if (did) {
          const appareil = record.devices[0];
          if (
            !appareil ||
            !(await toucherAppareil(
              appareil.id,
              appareil.lastSeenAt,
              appareil.revokedAt,
            ))
          ) {
            return null;
          }
        }

        token.role = record.role;
        token.name = record.name;
        token.picture = record.image;
      }
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.user.role = (token.role as "USER" | "ADMIN") ?? "USER";
      // L'écran des réglages doit pouvoir marquer « cet appareil » dans la
      // liste, et refuser de le fermer par la porte des autres.
      session.user.deviceId =
        typeof token.did === "string" ? token.did : null;
      return session;
    },
  },
});

/** Session requise. Renvoie l'identifiant, ou null si personne n'est connecté. */
export async function currentUserId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

/** « 3 septembre 2026 à 07:42 », dans le fuseau de l'association. */

