import assert from "node:assert/strict";
import { test } from "node:test";
import { BASE64_MAX, lireDictee, nettoyerTranscription } from "./dictee-rules";

test("les génériques que Whisper invente sur du silence sont écartés", () => {
  assert.equal(nettoyerTranscription(" Sous-titrage Société Radio-Canada"), "");
  assert.equal(nettoyerTranscription("Sous-titres réalisés par la communauté d'Amara.org"), "");
  assert.equal(nettoyerTranscription("Merci d'avoir regardé !"), "");
  // Une vraie phrase qui en parle n'est pas touchée.
  assert.equal(
    nettoyerTranscription("Rappelle-moi de regarder Radio-Canada ce soir."),
    "Rappelle-moi de regarder Radio-Canada ce soir.",
  );
  assert.equal(nettoyerTranscription("  Bonjour  "), "Bonjour");
});

test("une dictée WAV en base64 est acceptée", () => {
  assert.deepEqual(lireDictee({ audio: "UklGRiQA", format: "wav" }), { audio: "UklGRiQA", format: "wav" });
});

test("le reste est refusé avec une raison lisible", () => {
  assert.ok("erreur" in lireDictee(null));
  assert.ok("erreur" in lireDictee({ audio: "", format: "wav" }));
  assert.ok("erreur" in lireDictee({ audio: "UklGRiQA", format: "webm" }));
  assert.ok("erreur" in lireDictee({ audio: "pas du base64 !", format: "wav" }));
  assert.ok("erreur" in lireDictee({ audio: "A".repeat(BASE64_MAX + 4), format: "wav" }));
});

test("deux minutes de WAV 16 kHz tiennent dans la borne", () => {
  const octets = 120 * 16_000 * 2 + 44;
  assert.ok(Math.ceil(octets / 3) * 4 <= BASE64_MAX);
});
