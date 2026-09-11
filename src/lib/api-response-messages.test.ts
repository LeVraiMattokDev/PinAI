import assert from "node:assert/strict";
import { test } from "node:test";
import { apiGenerationMessages } from "@/lib/api-response-messages";

const inputMessages = [{ role: "user" as const, content: "Crée index.html" }];

test("PinCode utilise son protocole d'agent sans prompt de chatbot concurrent", () => {
  const messages = apiGenerationMessages({
    source: "PINCODE",
    personaIdentity: "Tu es un chatbot sans accès aux fichiers.",
    instructions: "Tu es PinCode et tu dois utiliser write_file.",
    inputMessages,
  });
  assert.deepEqual(messages, [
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
