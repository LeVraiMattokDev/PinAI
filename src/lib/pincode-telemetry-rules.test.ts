import assert from "node:assert/strict";
import { test } from "node:test";
import { nextPinCodeStatus, pinCodeRetentionDays, safePinCodeError, safePinCodeTask } from "@/lib/pincode-telemetry-rules";

test("la télémétrie PinCode masque les secrets et le contenu des blocs de code", () => {
  const task = safePinCodeTask("Configure API_KEY=super-secret-value puis ```ts\nconst privé = true\n```");
  assert.match(task, /API_KEY=\[secret masqué\]/);
  assert.match(task, /\[bloc de code masqué\]/);
  assert.doesNotMatch(task, /super-secret-value|privé/);
});

test("une erreur PinCode masque les formats de jetons reconnus", () => {
  const error = safePinCodeError("Authorization: Bearer pinai_oat_abcdefghijklmnopqrstuvwxyz123456");
  assert.doesNotMatch(error, /pinai_oat_|abcdefghijklmnopqrstuvwxyz/);
  assert.match(error, /\[secret masqué\]/);
});

test("les secrets usuels sont filtrés dans JSON, URLs, en-têtes et blocs incomplets", () => {
  const samples = [
    ['{"apiKey": "sensitive-value", "password": "two words"}', /sensitive-value|two words/],
    ["https://user:db-secret@db.test?q=1&access_token=url-secret", /db-secret|url-secret/],
    ["authorization: Basic dXNlcjpwYXNzd29yZA==", /dXNlcjpwYXNzd29yZA/],
    ["sk-proj-abcdefghijklmnopqrstuvwxyz github_pat_abcdefghijklmnopqrstuvwxyz", /abcdefghijklmnopqrstuvwxyz/],
    ["pinai_personal_api_key_abcdefghijklmnopqrstuvwxyz pinai_oat_abcdefghijklmnopqrstuvwxyz", /pinai_|abcdefghijklmnopqrstuvwxyz/],
    ["-----BEGIN PRIVATE KEY-----\nprivate-material\n-----END PRIVATE KEY-----", /private-material/],
    ["run ```ts\nprivate source", /private source/],
    ["eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abcdefghijklmnop", /eyJhbGci/],
  ] as const;
  for (const [value, secret] of samples) assert.doesNotMatch(safePinCodeError(value), secret);
});

test("les événements tardifs et signaux ne rouvrent pas une tâche finale", () => {
  for (const status of ["COMPLETED", "FAILED", "CANCELLED"] as const) {
    for (const event of ["task.started", "task.heartbeat", "task.completed", "provider.failed", "task.resumed"] as const) {
      assert.equal(nextPinCodeStatus(status, event), status);
    }
  }
  assert.equal(nextPinCodeStatus("WAITING", "task.heartbeat"), "WAITING");
  assert.equal(nextPinCodeStatus("BLOCKED", "task.started"), "BLOCKED");
  assert.equal(nextPinCodeStatus("WARNING", "task.resumed"), "RUNNING");
  assert.equal(nextPinCodeStatus("RUNNING", "provider.failed"), "WARNING");
  assert.equal(nextPinCodeStatus("WARNING", "verification", "COMPLETED"), "WARNING");
});

test("la rétention est bornée et retombe à 30 jours en cas de configuration invalide", () => {
  assert.equal(pinCodeRetentionDays("90"), 90);
  for (const value of ["0", "-1", "366", "NaN", "1.5", ""]) assert.equal(pinCodeRetentionDays(value), 30);
});

test("les tâches PinCode sont bornées pour ne pas copier une conversation entière", () => {
  assert.ok(safePinCodeTask("a".repeat(2_000)).length <= 600);
});
