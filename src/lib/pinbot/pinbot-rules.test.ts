import assert from "node:assert/strict";
import { test } from "node:test";
import { aAccesPinBot, aUnOrdinateur, debutDuMois, minutesDuMois, minutesUtilisees, peutAllumer } from "./acces-rules";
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

test("les heures se comptent au mois, comme le forfait les vend", () => {
  // 3 h vendues, 3 h disponibles : découpées à la semaine, elles devenaient 41 minutes.
  assert.equal(minutesDuMois(3), 180);
  assert.equal(minutesDuMois(0), 0);
  assert.equal(minutesDuMois(Number.NaN), 0);
});

test("le mois d'ordinateur repart le jour anniversaire, à minuit", () => {
  const ancre = new Date(2026, 8, 12, 15, 30); // 12 septembre, 15 h 30
  assert.deepEqual(debutDuMois(ancre, new Date(2026, 9, 7, 7, 0)), new Date(2026, 8, 12));
  assert.deepEqual(debutDuMois(ancre, new Date(2026, 9, 12, 0, 0)), new Date(2026, 9, 12));
  assert.deepEqual(debutDuMois(ancre, new Date(2027, 0, 3)), new Date(2026, 11, 12));
  // Le premier mois ne commence pas avant le compte.
  assert.deepEqual(debutDuMois(ancre, new Date(2026, 8, 20)), new Date(2026, 8, 12));
});

test("un compte né un 31 repart le dernier jour des mois courts", () => {
  const ancre = new Date(2026, 0, 31);
  assert.deepEqual(debutDuMois(ancre, new Date(2026, 2, 5)), new Date(2026, 1, 28));
  assert.deepEqual(debutDuMois(ancre, new Date(2026, 2, 31, 9)), new Date(2026, 2, 31));
  assert.deepEqual(debutDuMois(ancre, new Date(2026, 3, 30, 9)), new Date(2026, 3, 30));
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

test("la dernière place d'ordinateur reste aux forfaits payants", () => {
  assert.equal(peutAllumer(0, 2, false), true);
  assert.equal(peutAllumer(1, 2, false), false);
  assert.equal(peutAllumer(1, 2, true), true);
  assert.equal(peutAllumer(2, 2, true), false);
  // Une seule place : le gratuit la partage plutôt que de n'en avoir jamais.
  assert.equal(peutAllumer(0, 1, false), true);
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

import { argumentsCreation, empreinteDe, identifiantSur, LIMITES_PAR_DEFAUT, limitesDepuis, nomPont, portPublie } from "./conteneur-rules";

test("un identifiant forgé ne vise pas le conteneur d'un autre", () => {
  assert.throws(() => identifiantSur("../../etc"));
  assert.throws(() => identifiantSur("abc"));
  assert.equal(identifiantSur("CmUx6ijx40004r53xq8g589om"), "cmux6ijx40004r53xq8g589om");
});

test("le conteneur tourne sans privilège, borné, sans autre montage que son dossier", () => {
  const args = argumentsCreation("cmux6ijx40004r53xq8g589om");
  const apres = (option: string) => args[args.indexOf(option) + 1];
  assert.equal(apres("--user"), "1000:1000");
  assert.equal(apres("--cap-drop"), "ALL");
  assert.equal(apres("--security-opt"), "no-new-privileges:true");
  assert.equal(apres("--memory"), apres("--memory-swap"));
  assert.equal(apres("--publish"), "127.0.0.1::6080");
  assert.equal(args.filter((a) => a === "--mount" || a === "-v" || a === "--volume").length, 1);
  assert.match(apres("--mount"), /^type=volume,source=pinbot-dossier-[a-z0-9]+,target=\/home\/pinbot$/);
  assert.equal(args.includes("--privileged"), false);
  assert.equal(args.some((a) => a.includes("docker.sock")), false);
});

test("les limites viennent de l'environnement, sans dépasser les cœurs de la machine", () => {
  assert.deepEqual(limitesDepuis({}, 8), LIMITES_PAR_DEFAUT);
  assert.equal(limitesDepuis({ PINBOT_CPUS: "4" }, 2).cpus, 2);
  assert.equal(limitesDepuis({ PINBOT_CPUS: "1.5", PINBOT_MEMOIRE_MO: "2048" }, 4).cpus, 1.5);
  assert.equal(limitesDepuis({ PINBOT_MEMOIRE_MO: "abc" }, 4).memoireMo, LIMITES_PAR_DEFAUT.memoireMo);
});

test("l'empreinte change avec la configuration, pas d'un appel à l'autre", () => {
  const id = "cmux6ijx40004r53xq8g589om";
  const a = empreinteDe(argumentsCreation(id));
  assert.match(a ?? "", /^[0-9a-f]{16}$/);
  assert.equal(empreinteDe(argumentsCreation(id)), a);
  assert.notEqual(empreinteDe(argumentsCreation(id, { ...LIMITES_PAR_DEFAUT, cpus: 1 })), a);
});

test("le nom du pont tient dans les quinze caractères de Linux", () => {
  assert.ok(nomPont("cmux6ijx40004r53xq8g589om").length <= 15);
  assert.ok(nomPont("cmux6ijx40004r53xq8g589om").startsWith("pbc"));
});

test("seul un port publié sur la boucle locale est retenu", () => {
  assert.equal(portPublie("127.0.0.1:49153\n"), 49153);
  assert.equal(portPublie("0.0.0.0:49153\n"), null);
});

import { ouvrir, sceller } from "./jeton-ecran-rules";

test("un jeton d'écran s'ouvre avec le bon secret, pas autrement", () => {
  const contenu = { u: "cmux6ijx40004r53xq8g589om", p: 49153, m: "vue" as const, g: 2, e: Date.now() + 60_000 };
  const jeton = sceller(contenu, "secret-de-test-assez-long-pour-servir");
  assert.deepEqual(ouvrir(jeton, "secret-de-test-assez-long-pour-servir"), contenu);
  assert.equal(ouvrir(jeton, "un-autre-secret-tout-aussi-long-que-lui"), null);
});

test("un jeton échu, modifié ou sans bail de prise en main est refusé", () => {
  const secret = "secret-de-test-assez-long-pour-servir";
  assert.equal(ouvrir(sceller({ u: "x", p: 49153, m: "vue", g: 1, e: Date.now() - 1 }, secret), secret), null);
  assert.equal(ouvrir(sceller({ u: "x", p: 49153, m: "controle", g: 1, e: Date.now() + 60_000 }, secret), secret), null);
  const jeton = sceller({ u: "x", p: 49153, m: "vue", g: 1, e: Date.now() + 60_000 }, secret);
  const falsifie = jeton.slice(0, -2) + (jeton.endsWith("A") ? "BB" : "AA");
  assert.equal(ouvrir(falsifie, secret), null);
  assert.equal(ouvrir(sceller({ u: "x", p: 22, m: "vue", g: 1, e: Date.now() + 60_000 }, secret), secret), null);
});

import { decisionDroits, DELAI_GRACE_MS } from "./acces-rules";

test("la fin d'un abonnement efface tout, tout de suite", () => {
  assert.deepEqual(decisionDroits(null, null, new Date(), true), { action: "supprimer", quoi: "tout" });
});

test("une perte d'accès par une autre voie attend vingt-quatre heures", () => {
  const t0 = new Date("2026-10-07T10:00:00Z");
  assert.deepEqual(decisionDroits(null, null, t0, false), { action: "marquer" });
  assert.deepEqual(decisionDroits(null, t0, new Date(t0.getTime() + 60_000), false), { action: "rien" });
  assert.deepEqual(decisionDroits(null, t0, new Date(t0.getTime() + DELAI_GRACE_MS), false), { action: "supprimer", quoi: "tout" });
});

test("un forfait qui garde le bot sans ordinateur n'efface que l'ordinateur", () => {
  assert.deepEqual(
    decisionDroits({ pinbotInclus: true, pinbotHeuresMois: 0 }, null, new Date(), true),
    { action: "supprimer", quoi: "ordinateur" }
  );
});

test("des droits retrouvés pendant le délai annulent la suppression", () => {
  assert.deepEqual(decisionDroits({ pinbotInclus: true, pinbotHeuresMois: 10 }, new Date(), new Date(), false), { action: "lever" });
});
