import assert from "node:assert/strict";
import { test } from "node:test";
import { etiquetteAppareil } from "./etiquette-appareil";

const UA = {
  chromeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36",
  edgeWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 Edg/151.0.0.0",
  safariMac:
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
  safariIphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
  firefoxLinux:
    "Mozilla/5.0 (X11; Linux x86_64; rv:126.0) Gecko/20100101 Firefox/126.0",
  chromeAndroid:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Mobile Safari/537.36",
  operaWindows:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 OPR/110.0.0.0",
};

test("le navigateur et le systeme se lisent en clair", () => {
  assert.equal(etiquetteAppareil(UA.chromeWindows), "Chrome sur Windows");
  assert.equal(etiquetteAppareil(UA.firefoxLinux), "Firefox sur Linux");
  assert.equal(etiquetteAppareil(UA.safariIphone), "Safari sur iPhone");
  assert.equal(etiquetteAppareil(UA.chromeAndroid), "Chrome sur Android");
});

test("les navigateurs qui se declarent Chrome gardent leur nom", () => {
  // Edge et Opera annoncent tous deux « Chrome/151 » : sans l'ordre des
  // tests, l'utilisateur verrait Chrome sur une machine où il n'en a pas.
  assert.equal(etiquetteAppareil(UA.edgeWindows), "Edge sur Windows");
  assert.equal(etiquetteAppareil(UA.operaWindows), "Opera sur Windows");
});

test("Safari n'est reconnu que lorsque personne d'autre ne l'est", () => {
  // Chrome écrit « Safari/537.36 » dans son propre en-tête.
  assert.equal(etiquetteAppareil(UA.safariMac), "Safari sur macOS");
  assert.ok(!etiquetteAppareil(UA.chromeWindows).startsWith("Safari"));
});

test("un Chrome sans tete reste un Chrome", () => {
  // Le navigateur des captures automatiques s'annonce « HeadlessChrome », et
  // ecrit « Safari/537.36 » comme les autres : sans egard, on l'etiquetait
  // Safari sur Windows, ce qui n'existe pas.
  assert.equal(
    etiquetteAppareil(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/151.0.0.0 Safari/537.36",
    ),
    "Chrome sur Windows",
  );
});

test("un en-tete absent ou inconnu ne fabrique pas un faux nom", () => {
  assert.equal(etiquetteAppareil(""), "Appareil inconnu");
  assert.equal(etiquetteAppareil("   "), "Appareil inconnu");
  assert.equal(etiquetteAppareil("curl/8.4.0"), "Appareil inconnu");
});

test("un systeme sans navigateur reconnu reste nomme", () => {
  assert.equal(
    etiquetteAppareil("Mozilla/5.0 (Windows NT 10.0) UnNavigateurInconnu/1.0"),
    "Navigateur sur Windows",
  );
});

test("deux visites du meme navigateur donnent la meme etiquette", () => {
  // C'est ce qui evite d'ouvrir une ligne, et d'envoyer une alerte, a chaque
  // connexion depuis la machine habituelle.
  const a = UA.chromeWindows;
  const b = a.replace("Chrome/151.0.0.0", "Chrome/152.0.0.0");
  assert.equal(etiquetteAppareil(a), etiquetteAppareil(b));
});
