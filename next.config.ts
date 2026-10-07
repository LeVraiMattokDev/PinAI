import path from "node:path";
import type { NextConfig } from "next";

/**
 * Durcissement du navigateur.
 *
 * `frame-ancestors` est le point important : sans lui, `/parametres`
 * (suppression définitive du compte) et `/oauth/authorize` (un clic délivre
 * un jeton) sont plaçables dans une iframe tierce et cliquables à l'aveugle.
 *
 * `script-src` est volontairement absent : Next.js injecte des scripts inline
 * pour l'hydratation, et la valeur correcte demande un nonce par requête.
 * `default-src 'self'` les couvre déjà. `style-src` garde `'unsafe-inline'`
 * parce que tout le projet stylise en `style={{ … }}`.
 */
const enTetesSecurite = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // Le micro, pour la dictée, et seulement pour le site lui-même : une
    // page tierce intégrée n'y aurait pas accès.
    value: "camera=(), microphone=(self), geolocation=(), payment=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains",
  },
  {
    // En observation d'abord. Le blocage du cadrage, lui, est déjà effectif
    // par `X-Frame-Options` ci-dessus — c'est le risque le plus concret et il
    // n'attend pas. Pour passer en application : renommer cette clé en
    // `Content-Security-Policy` après avoir vérifié qu'aucune violation n'est
    // signalée en console, en particulier sur la connexion Google (le
    // formulaire de `signIn` part en `self` puis redirige vers Google, et les
    // navigateurs ne traitent pas tous la redirection de la même façon).
    key: "Content-Security-Policy-Report-Only",
    value: [
      "default-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      // Les images du chat et les cartes d'étudiant sont des data URL.
      // `google-analytics.com` sert le pixel de repli quand `fetch` échoue.
      "img-src 'self' data: blob: https://*.google-analytics.com",
      "style-src 'self' 'unsafe-inline'",
      // La mesure d'audience n'est chargée qu'après un consentement explicite,
      // mais la politique, elle, est statique : il faut donc autoriser l'hôte
      // de Google ici de toute façon, sans quoi le script serait refusé au
      // moment même où le visiteur vient de dire oui.
      //
      // Pas de `'unsafe-inline'` : il viderait `script-src` de sa raison
      // d'être. L'extrait de configuration de gtag est inline, comme les
      // scripts d'hydratation de Next — c'est la même question, et elle se
      // règle par un nonce, à faire avant de passer la politique en
      // application. D'ici là, elle reste en observation.
      "script-src 'self' https://www.googletagmanager.com",
      "connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Annoncer le framework et sa version ne sert qu'à celui qui cherche une
  // faille connue.
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: enTetesSecurite,
      },
      {
        source: "/install.ps1",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
        ],
      },
      {
        source: "/install.sh",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
        ],
      },
    ];
  },
  turbopack: {
    // Un package-lock.json traîne dans le dossier utilisateur ; sans cela
    // Turbopack remonte jusqu'à C:\Users\<vous> pour deviner la racine.
    root: path.resolve(import.meta.dirname),
  },
};

export default nextConfig;
