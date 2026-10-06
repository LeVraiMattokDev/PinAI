import assert from "node:assert/strict";
import { test } from "node:test";
import { aAccesPinBot, aUnOrdinateur, minutesDuCycle, minutesUtilisees } from "./acces-rules";
import { decider } from "./accord-rules";
import { planifier, prochaineExecution, tropFrequent } from "./routines-rules";
import { estActif, estTerminal, peutPasser } from "./taches-rules";

test("PinBot suit le drapeau du forfait, l'ordinateur ses heures", () => {
  assert.equal(aAccesPinBot(null), false);
  assert.equal(aAccesPinBot({ pinbotInclus: true, pinbotHeuresMois: 0 }), true);
  assert.equal(aUnOrdinateur({ pinbotInclus: true, pinbotHeuresMois: 0 }), false);
  assert.equal(aUnOrdinateur({ pinbotInclus: true, pinbotHeuresMois: 20 }), true);
  assert.equal(aUnOrdinateur({ pinbotInclus: false, pinbotHeuresMois: 20 }), false);
});

test("les heures mensuelles se découpent comme le budget, pas par quatre", () => {
  // 20 h par mois : 1200 minutes / 4,348 semaines.
  assert.equal(minutesDuCycle(20), 275);
  assert.equal(minutesDuCycle(0), 0);
  assert.equal(minutesDuCycle(Number.NaN), 0);
});

test("une session ouverte compte jusqu'à maintenant, une ancienne seulement depuis le cycle", () => {
  const depuis = new Date("2026-10-05T00:00:00Z");
  const maintenant = new Date("2026-10-05T02:00:00Z");
  assert.equal(
    minutesUtilisees(
      [
        { debut: new Date("2026-10-04T23:30:00Z"), fin: new Date("2026-10-05T00:30:00Z") },
        { debut: new Date("2026-10-05T01:00:00Z"), fin: null },
      ],
      depuis,
      maintenant
    ),
    90
  );
});

test("une tâche terminée ne repart pas", () => {
  assert.equal(peutPasser("terminee", "en_file"), false);
  assert.equal(peutPasser("attend_accord", "en_file"), true);
  assert.equal(peutPasser("en_cours", "attend_reponse"), true);
  assert.equal(estTerminal("annulee"), true);
  assert.equal(estActif("attend_reponse"), true);
});

test("« chaque lundi à 8 h » tombe à 8 h en Valais, heure d'été comme d'hiver", () => {
  const ete = prochaineExecution(["0 8 * * 1"], "Europe/Zurich", new Date("2026-10-06T12:00:00Z"));
  assert.equal(ete?.toISOString(), "2026-10-12T06:00:00.000Z");
  const hiver = prochaineExecution(["0 8 * * 1"], "Europe/Zurich", new Date("2026-11-03T12:00:00Z"));
  assert.equal(hiver?.toISOString(), "2026-11-09T07:00:00.000Z");
});

test("une routine trop fréquente est refusée", () => {
  assert.equal(tropFrequent(["*/5 * * * *"], "Europe/Zurich", new Date()), true);
  assert.equal(tropFrequent(["0 * * * *"], "Europe/Zurich", new Date()), false);
  const r = planifier({ cron: "* * * * *" }, "Europe/Zurich", new Date());
  assert.ok("erreur" in r);
});

test("un rappel dans 30 minutes est une exécution unique", () => {
  const maintenant = new Date("2026-10-06T12:00:00Z");
  const r = planifier({ dansMinutes: 30 }, "Europe/Zurich", maintenant);
  assert.deepEqual(r, { crons: ["@once"], prochaine: new Date("2026-10-06T12:30:00Z") });
  assert.ok("erreur" in planifier({ le: "2020-01-01T00:00:00Z" }, "Europe/Zurich", maintenant));
  assert.ok("erreur" in planifier({ cron: "0 8 * * 1" }, "Mars/Olympus", maintenant));
});

test("cliquer sur « Payer » demande votre accord, lire une page non", () => {
  const elements = {
    e1: { role: "button", nom: "Payer 49,90 CHF" },
    e2: { role: "link", nom: "Voir les conditions" },
    e3: { role: "textbox", nom: "Mot de passe", type: "password" },
  };
  assert.equal(decider("navigateur_agir", { actions: [{ kind: "click", ref: "e2" }] }, elements).decision, "libre");
  assert.equal(decider("navigateur_agir", { actions: [{ kind: "click", ref: "e1" }] }, elements).decision, "accord");
  assert.equal(
    decider("navigateur_agir", { actions: [{ kind: "fill", ref: "e3", text: "secret" }] }, elements).decision,
    "interdit"
  );
  assert.equal(decider("navigateur_agir", { actions: [{ kind: "submit", ref: "e2" }] }, elements).decision, "accord");
});

test("le terminal demande l'accord pour envoyer, pas pour calculer", () => {
  assert.equal(decider("terminal", { commande: "python3 analyse.py && ls -la" }).decision, "libre");
  assert.equal(decider("terminal", { commande: "curl https://example.org/page.html -o page.html" }).decision, "libre");
  assert.equal(decider("terminal", { commande: "curl -X POST https://api.example.org -d @x.json" }).decision, "accord");
  assert.equal(decider("terminal", { commande: "git push origin main" }).decision, "accord");
  assert.equal(decider("terminal", { commande: "rm -rf /etc" }).decision, "accord");
  assert.equal(decider("terminal", { commande: "rm -rf build" }).decision, "libre");
});

import { compacter, garderDerniereImage } from "./contexte-rules";
import type { ChatMessage } from "@/lib/llm";

test("seule la dernière capture reste dans le contexte", () => {
  const image = (url: string): ChatMessage => ({
    role: "user",
    content: [{ type: "text", text: "Écran :" }, { type: "image_url", image_url: { url } }],
  });
  const r = garderDerniereImage([image("a"), { role: "assistant", content: "ok" }, image("b")]);
  assert.equal(JSON.stringify(r[0]).includes('"url":"a"'), false);
  assert.equal(JSON.stringify(r[2]).includes('"url":"b"'), true);
});

test("les vieux résultats d'outils raccourcissent, les récents et la structure non", () => {
  const long = "x".repeat(10_000);
  const messages: ChatMessage[] = [
    { role: "system", content: "s" },
    { role: "assistant", content: null, tool_calls: [{ id: "1", type: "function", function: { name: "terminal", arguments: "{}" } }] },
    { role: "tool", tool_call_id: "1", content: long },
    { role: "assistant", content: null, tool_calls: [{ id: "2", type: "function", function: { name: "terminal", arguments: "{}" } }] },
    { role: "tool", tool_call_id: "2", content: long },
  ];
  const r = compacter(messages, 12_000, 2);
  assert.equal(r.length, messages.length);
  assert.ok((r[2].content as string).length < 2_000);
  assert.equal((r[4].content as string).length, 10_000);
  assert.equal(r[2].tool_call_id, "1");
});
