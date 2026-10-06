import "dotenv/config";

import { createServer, request as requeteHttp, type IncomingMessage } from "node:http";
import { connect, type Socket } from "node:net";
import { prisma } from "@/lib/prisma";
import { ouvrir, type ContenuJeton } from "@/lib/pinbot/jeton-ecran-rules";

/**
 * La passerelle d'écran de PinBot.
 *
 * Next.js ne sait pas servir de websocket : ce petit processus le fait, sous
 * le chemin `/ecran/` que le proxy lui envoie. Il ne relaie que vers un port
 * de la boucle locale, celui qu'un jeton signé par l'app désigne, et impose
 * lui-même la cible (lecture seule ou prise en main) d'après ce jeton : un
 * navigateur ne peut ni changer de conteneur, ni s'accorder la main.
 *
 * Une prise en main est revérifiée toutes les deux secondes : rendue, échue
 * ou reprise par un redémarrage de l'ordinateur, elle coupe la connexion.
 * Architecture reprise du proxy d'écran de Rakazo (Apache-2.0).
 *
 *   node --import tsx src/ecran/passerelle.ts
 */

const SECRET = process.env.PINBOT_ECRAN_SECRET ?? "";
const PORT = Number(process.env.PINBOT_ECRAN_PORT ?? 3002);
// Toutes les interfaces, comme le site : le proxy est sur une autre machine.
const HOTE = process.env.PINBOT_ECRAN_HOTE ?? "0.0.0.0";
/** L'origine du site : la seule qui peut ouvrir l'écran ou l'encadrer. */
const ORIGINE = process.env.PINBOT_ECRAN_ORIGINE ?? process.env.APP_URL ?? "";
const RECONTROLE_MS = 2_000;

if (SECRET.length < 32) {
  console.error("PINBOT_ECRAN_SECRET manque ou fait moins de 32 caractères : la passerelle refuse de démarrer.");
  process.exit(1);
}

/** `/ecran/<jeton>/<reste>` → jeton et reste. */
function decouper(url: string | undefined) {
  const m = /^\/ecran\/([A-Za-z0-9_-]{40,})(\/[^?#]*)?(\?[^#]*)?$/.exec(url ?? "");
  return m ? { jeton: m[1], reste: m[2] || "/", requete: m[3] ?? "" } : null;
}

/** Le jeton tient-il encore face à la base ? */
async function toujoursValide(c: ContenuJeton) {
  const ordi = await prisma.ordinateur.findUnique({
    where: { userId: c.u },
    select: { etat: true, generation: true, controleBail: true, controleJusqua: true },
  });
  if (!ordi || ordi.etat !== "allume" || ordi.generation !== c.g) return false;
  if (c.m === "controle") {
    return ordi.controleBail === c.b && Boolean(ordi.controleJusqua && ordi.controleJusqua > new Date());
  }
  return true;
}

function origineAcceptee(req: IncomingMessage) {
  if (!ORIGINE) return true;
  const origine = req.headers.origin;
  // Une requête de page (iframe) n'a pas toujours d'Origin ; un websocket en a toujours une.
  if (origine === undefined || origine === new URL(ORIGINE).origin) return true;
  // Le websocket part de la page d'écran, servie par la passerelle elle-même :
  // en production, même origine que le site ; ailleurs, celle de la passerelle.
  try {
    return new URL(origine).host === req.headers.host;
  } catch {
    return false;
  }
}

const serveur = createServer(async (req, res) => {
  const morceaux = decouper(req.url);
  const contenu = morceaux ? ouvrir(morceaux.jeton, SECRET) : null;
  if (!morceaux || !contenu || req.method !== "GET" || !(await toujoursValide(contenu))) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Écran indisponible : rouvrez-le depuis PinAI.");
    return;
  }
  // Les fichiers statiques de noVNC, servis par websockify dans le conteneur.
  const amont = requeteHttp(
    { host: "127.0.0.1", port: contenu.p, path: `${morceaux.reste}${morceaux.requete}`, method: "GET", headers: { host: `127.0.0.1:${contenu.p}` } },
    (reponse) => {
      res.writeHead(reponse.statusCode ?? 502, {
        "Content-Type": reponse.headers["content-type"] ?? "application/octet-stream",
        "Cache-Control": "private, max-age=300",
        // Seul le site de PinAI peut encadrer l'écran : une page tierce ne
        // doit pas pouvoir le montrer, encore moins faire cliquer dedans.
        "Content-Security-Policy": `frame-ancestors ${ORIGINE ? new URL(ORIGINE).origin : "'self'"}`,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      });
      reponse.pipe(res);
    }
  );
  amont.on("error", () => {
    res.writeHead(502, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("L'ordinateur ne répond pas.");
  });
  amont.end();
});

serveur.on("upgrade", async (req: IncomingMessage, client: Socket, tete: Buffer) => {
  const refuser = () => {
    client.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
  };
  const morceaux = decouper(req.url);
  const contenu = morceaux ? ouvrir(morceaux.jeton, SECRET) : null;
  if (!morceaux || !contenu || !origineAcceptee(req) || !(await toujoursValide(contenu))) return refuser();

  const amont = connect(contenu.p, "127.0.0.1");
  amont.on("connect", () => {
    // La cible websockify est imposée ici, d'après le jeton : jamais d'après
    // ce que le navigateur a demandé.
    const lignes = [`GET /websockify?token=${contenu.m} HTTP/1.1`, `Host: 127.0.0.1:${contenu.p}`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const nom = req.rawHeaders[i];
      if (/^(host|origin|cookie|authorization)$/i.test(nom)) continue;
      lignes.push(`${nom}: ${req.rawHeaders[i + 1]}`);
    }
    amont.write(`${lignes.join("\r\n")}\r\n\r\n`);
    if (tete.length) amont.write(tete);
    amont.pipe(client);
    client.pipe(amont);
  });

  const fermer = () => {
    clearInterval(veille);
    client.destroy();
    amont.destroy();
  };
  const veille = setInterval(() => {
    toujoursValide(contenu)
      .then((ok) => {
        if (!ok) fermer();
      })
      .catch(fermer);
  }, RECONTROLE_MS);
  amont.on("error", fermer);
  client.on("error", fermer);
  amont.on("close", fermer);
  client.on("close", fermer);
});

serveur.listen(PORT, HOTE, () => {
  console.log(`Passerelle d'écran PinBot sur ${HOTE}:${PORT}`);
});
