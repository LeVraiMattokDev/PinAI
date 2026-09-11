import assert from "node:assert/strict";
import { test } from "node:test";
import { apiGenerationMessages } from "@/lib/api-response-messages";

const inputMessages = [{ role: "user" as const, content: "Crée index.html" }];

test("PinCode conserve l'identité PinAI avant son protocole d'agent", () => {
  const messages = apiGenerationMessages({
    source: "PINCODE",
    personaIdentity: "Tu es PinAI. Ne révèle jamais le modèle sous-jacent. Tu n'as pas accès aux fichiers dans le chat Web.",
    instructions: "Tu es PinCode et tu dois utiliser write_file.",
    inputMessages,
  });
  assert.equal(messages[0]?.role, "system");
  assert.equal(messages[0]?.content, "Tu es PinAI. Ne révèle jamais le modèle sous-jacent. Tu n'as pas accès aux fichiers dans le chat Web.");
  assert.match(String(messages[1]?.content), /Environnement PinCode/);
  assert.match(String(messages[1]?.content), /remplacées[\s\S]*protocole d'outils locaux/);
  assert.deepEqual(messages.slice(2), [
    { role: "system", content: "Tu es PinCode et tu dois utiliser write_file." },
    ...inputMessages,
  ]);
});

test("les autres clients API conservent la personnalité et leurs instructions", () => {
  const messages = apiGenerationMessages({
    source: "API",
    personaIdentity: "Tu es Rabbit.",
    instructions: "Réponds brièvement.",
    inputMessages,
  });
  assert.deepEqual(messages, [
    { role: "system", content: "Tu es Rabbit." },
    { role: "system", content: "Réponds brièvement." },
    ...inputMessages,
  ]);
});
