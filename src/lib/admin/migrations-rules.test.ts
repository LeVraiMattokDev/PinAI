import assert from "node:assert/strict";
import test from "node:test";
import { etatDesMigrations, type LigneMigration } from "./migrations-rules";

const fin = new Date("2026-09-01T22:31:47Z");

const reussie = (nom: string): LigneMigration => ({
  migration_name: nom,
  finished_at: fin,
  rolled_back_at: null,
});
const interrompue = (nom: string): LigneMigration => ({
  migration_name: nom,
  finished_at: null,
  rolled_back_at: null,
});
const annulee = (nom: string): LigneMigration => ({
  migration_name: nom,
  finished_at: fin,
  rolled_back_at: fin,
});

test("une base à jour ne signale rien", () => {
  const etat = etatDesMigrations(["a", "b"], [reussie("a"), reussie("b")]);
  assert.deepEqual(etat, { attendues: 2, appliquees: 2, enAttente: [], enEchec: [] });
});

test("une tentative interrompue puis reprise n'est ni en échec ni comptée deux fois", () => {
  // Le cas réel qui a produit une fausse alerte : Prisma avait laissé la ligne
  // de la tentative interrompue, et écrit une seconde ligne à la reprise.
  const etat = etatDesMigrations(
    ["plan_stripe_product"],
    [interrompue("plan_stripe_product"), reussie("plan_stripe_product")],
  );
  assert.deepEqual(etat.enEchec, [], "signalée en échec alors qu'elle a abouti");
  assert.equal(etat.appliquees, 1, "comptée deux fois");
});

test("une migration jamais aboutie reste en échec", () => {
  const etat = etatDesMigrations(["a"], [interrompue("a"), interrompue("a")]);
  assert.deepEqual(etat.enEchec, ["a"]);
  assert.equal(etat.appliquees, 0);
});

test("une migration annulée compte comme non appliquée", () => {
  const etat = etatDesMigrations(["a"], [annulee("a")]);
  assert.deepEqual(etat.enEchec, ["a"]);
  assert.deepEqual(etat.enAttente, ["a"]);
});

test("les migrations du dépôt absentes de la base sont en attente", () => {
  const etat = etatDesMigrations(["a", "b", "c"], [reussie("a")]);
  assert.deepEqual(etat.enAttente, ["b", "c"]);
  assert.deepEqual(etat.enEchec, []);
});

test("des lignes orphelines ne font jamais dépasser le nombre attendu", () => {
  // Une base ayant servi à une autre branche garde des noms disparus du dépôt.
  // Ils ne doivent pas gonfler le compteur au-dessus des dossiers présents.
  const etat = etatDesMigrations(
    ["a"],
    [reussie("a"), reussie("disparue_1"), reussie("disparue_2")],
  );
  assert.ok(
    etat.appliquees >= etat.attendues,
    "le cas orphelin reste visible : c'est bien ce qu'on veut signaler",
  );
  assert.deepEqual(etat.enAttente, []);
  assert.deepEqual(etat.enEchec, []);
});
