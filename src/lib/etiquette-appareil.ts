/**
 * Nomme un appareil à partir de son en-tête `User-Agent`.
 *
 * « Chrome sur Windows » : c'est ce que l'utilisateur doit lire pour
 * reconnaître, ou non, la machine qui vient d'ouvrir son compte. Une chaîne
 * `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36…` ne lui dit
 * rien, et l'en-tête complet reste en base pour lever un doute.
 *
 * L'ordre des tests n'est pas décoratif : presque tous les navigateurs se
 * déclarent « Mozilla », les dérivés de Chrome se déclarent « Chrome », et
 * Safari est nommé par Chrome lui-même. On va donc du plus particulier au
 * plus général, et le premier qui répond gagne.
 *
 * Fonction pure, sans dépendance : c'est ce qui la rend testable, et elle
 * l'est dans `etiquette-appareil.test.ts`.
 */

const NAVIGATEURS: [nom: string, motif: RegExp][] = [
  ["Edge", /\bEdgA?i?\//],
  ["Opera", /\bOPR\/|\bOpera\//],
  ["Samsung Internet", /SamsungBrowser\//],
  ["Vivaldi", /\bVivaldi\//],
  ["Brave", /\bBrave\//],
  ["Firefox", /\bFirefox\/|\bFxiOS\//],
  // Sans limite de mot à gauche : « HeadlessChrome/151 » est un Chrome, et le
  // nommer Safari — le seul motif qui resterait — serait un contresens.
  ["Chrome", /Chrome\/|\bCriOS\//],
  ["Safari", /\bSafari\//],
];

const SYSTEMES: [nom: string, motif: RegExp][] = [
  ["Android", /\bAndroid\b/],
  ["iPhone", /\biPhone\b/],
  ["iPad", /\biPad\b/],
  ["Windows", /\bWindows\b/],
  ["macOS", /\bMac OS X\b|\bMacintosh\b/],
  ["Linux", /\bLinux\b|\bX11\b/],
];

function premier(ua: string, table: [string, RegExp][]): string | null {
  for (const [nom, motif] of table) if (motif.test(ua)) return nom;
  return null;
}

export function etiquetteAppareil(userAgent: string): string {
  const ua = (userAgent ?? "").trim();
  if (!ua) return "Appareil inconnu";

  const navigateur = premier(ua, NAVIGATEURS);
  const systeme = premier(ua, SYSTEMES);

  if (navigateur && systeme) return `${navigateur} sur ${systeme}`;
  if (navigateur) return navigateur;
  if (systeme) return `Navigateur sur ${systeme}`;
  return "Appareil inconnu";
}
