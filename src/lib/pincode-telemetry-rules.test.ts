import assert from "node:assert/strict";
import { test } from "node:test";
import { safePinCodeError, safePinCodeTask } from "@/lib/pincode-telemetry-rules";

test("la télémétrie PinCode masque les secrets et le contenu des blocs de code", () => {
  const task = safePinCodeTask("Configure API_KEY=super-secret-value puis ```ts\nconst privé = true\n```");
  assert.match(task, /API_KEY=\[secret masqué\]/);
  assert.match(task, /\[bloc de code masqué\]/);
  assert.doesNotMatch(task, /super-secret-value|privé/);
});

test("une erreur PinCode ne conserve jamais un jeton", () => {
  const error = safePinCodeError("Authorization: Bearer pinai_oat_abcdefghijklmnopqrstuvwxyz123456");
  assert.doesNotMatch(error, /pinai_oat_|abcdefghijklmnopqrstuvwxyz/);
  assert.match(error, /\[secret masqué\]/);
});

test("les tâches PinCode sont bornées pour ne pas copier une conversation entière", () => {
  assert.ok(safePinCodeTask("a".repeat(2_000)).length <= 600);
});
