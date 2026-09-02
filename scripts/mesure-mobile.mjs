/**
 * Cherche ce qui déborde d'une largeur de téléphone.
 *
 * Chrome ne laisse pas sa fenêtre descendre sous ~500 px, et son émulation
 * retombe sur 980. On contraint donc la largeur du corps de page : les media
 * queries restent celles de 500 px, ce qui suffit — les deux points de rupture
 * du site (860 et 560) y sont déjà actifs.
 *
 *   node mesure.mjs /tarifs 360
 */
const chemin = process.argv[2] ?? "/";
const largeur = Number(process.argv[3] ?? 360);
const port = process.env.PORT_SITE ?? "3100";

const cibles = await (await fetch("http://127.0.0.1:9222/json/list")).json();
const page = cibles.find((c) => c.type === "page");
if (!page) throw new Error("aucun onglet");

const ws = new WebSocket(page.webSocketDebuggerUrl);
let n = 0;
const attente = new Map();
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.id && attente.has(m.id)) {
    attente.get(m.id)(m.result);
    attente.delete(m.id);
  }
});
await new Promise((r) => ws.addEventListener("open", r));
const envoyer = (method, params = {}) =>
  new Promise((r) => {
    const id = ++n;
    attente.set(id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });

// Une session peut être injectée pour mesurer les écrans protégés.
if (process.env.SESSION) {
  await envoyer("Network.enable");
  await envoyer("Network.setCookie", {
    name: "authjs.session-token",
    value: process.env.SESSION,
    domain: "localhost",
    path: "/",
    httpOnly: true,
  });
}
await envoyer("Page.enable");
await envoyer("Page.navigate", { url: `http://localhost:${port}${chemin}` });
await new Promise((r) => setTimeout(r, 4000));

const script = `(() => {
  const L = ${largeur};
  document.body.style.width = L + "px";
  document.body.style.margin = "0";
  document.body.getBoundingClientRect();
  const debordent = [];
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    // Le badge du mode developpement est superpose a toutes les pages et
    // n'existe pas en production : il fausserait chaque mesure.
    if (el.closest("nextjs-portal, [data-nextjs-toast], [data-next-badge-root]")) continue;
    // Une rangee qui defile horizontalement deborde par construction : ses
    // enfants ne cassent pas la page, ils se font faire defiler.
    let defilant = false;
    for (let a = el.parentElement; a; a = a.parentElement) {
      const ox = getComputedStyle(a).overflowX;
      if (ox === "auto" || ox === "scroll") { defilant = true; break; }
    }
    if (defilant) continue;
    if (el.tagName.toLowerCase() === "nextjs-portal") continue;
    const trop = Math.round(r.right - L);
    if (trop > 1) {
      let d = 0, p = el; while ((p = p.parentElement)) d++;
      debordent.push({
        profondeur: d,
        balise: el.tagName.toLowerCase(),
        classe: typeof el.className === "string" ? el.className : "",
        largeur: Math.round(r.width),
        deborde: trop,
        texte: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 45),
        style: (el.getAttribute("style") || "").slice(0, 90),
      });
    }
  }
  debordent.sort((a, b) => a.profondeur - b.profondeur || b.deborde - a.deborde);
  return JSON.stringify({ largeurTestee: L, nombre: debordent.length, premiers: debordent.slice(0, 6) }, null, 1);
})()`;

const res = await envoyer("Runtime.evaluate", { expression: script, returnByValue: true });
console.log(res.result?.value ?? JSON.stringify(res));
ws.close();
