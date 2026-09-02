import assert from "node:assert/strict";
import { test } from "node:test";
import { debutDuCycle, finDuCycle } from "./dates";

/** Un jour civil local, écrit lisiblement. */
const jour = (a: number, m: number, j: number, h = 0) =>
  new Date(a, m - 1, j, h, 0, 0, 0);

test("le cycle repart le jour anniversaire du compte", () => {
  // Compte créé un jeudi : le quota repart tous les jeudis, pas le lundi.
  const ancre = jour(2026, 1, 8, 14); // jeudi après-midi
  assert.deepEqual(debutDuCycle(ancre, jour(2026, 1, 8, 23)), jour(2026, 1, 8));
  assert.deepEqual(debutDuCycle(ancre, jour(2026, 1, 14)), jour(2026, 1, 8));
  assert.deepEqual(debutDuCycle(ancre, jour(2026, 1, 15)), jour(2026, 1, 15));
  assert.deepEqual(debutDuCycle(ancre, jour(2026, 3, 5)), jour(2026, 3, 5));
});

test("le début de cycle tombe toujours à minuit", () => {
  const debut = debutDuCycle(jour(2026, 1, 8, 17), jour(2026, 4, 2, 9));
  assert.equal(debut.getHours(), 0);
  assert.equal(debut.getMinutes(), 0);
  assert.equal(debut.getSeconds(), 0);
  assert.equal(debut.getMilliseconds(), 0);
});

test("le changement d'heure ne décale pas le jour de remise à zéro", () => {
  // Dernier dimanche de mars 2026 : l'heure d'été. Une semaine y dure 167
  // heures, et un décompte en millisecondes ferait glisser le cycle d'un jour.
  const ancre = jour(2026, 3, 12); // un jeudi
  for (const [mois, quantieme] of [
    [3, 26],
    [4, 2],
    [4, 9],
    [11, 5],
  ] as const) {
    const debut = debutDuCycle(ancre, jour(2026, mois, quantieme, 12));
    assert.equal(
      debut.getDay(),
      ancre.getDay(),
      `${quantieme}/${mois} : le cycle a changé de jour de semaine`
    );
    assert.equal(debut.getHours(), 0);
  }
});

test("une ancre dans le futur ne fait pas repartir le compteur en arrière", () => {
  const ancre = jour(2027, 6, 1);
  assert.deepEqual(debutDuCycle(ancre, jour(2026, 9, 2)), jour(2027, 6, 1));
});

test("la remise à zéro suit d'une semaine, en jours civils", () => {
  const ancre = jour(2026, 3, 12);
  const debut = debutDuCycle(ancre, jour(2026, 3, 27));
  const fin = finDuCycle(ancre, jour(2026, 3, 27));
  assert.equal(fin.getDay(), debut.getDay());
  assert.ok(fin > debut);
  const ecart = Math.round((fin.getTime() - debut.getTime()) / 3_600_000);
  assert.ok(ecart === 168 || ecart === 167 || ecart === 169, `${ecart} heures`);
});

test("la période en cours contient le moment présent", () => {
  const ancre = jour(2026, 2, 17, 8);
  for (let n = 0; n < 60; n += 1) {
    const maintenant = new Date(jour(2026, 2, 17).getTime() + n * 86_400_000);
    const debut = debutDuCycle(ancre, maintenant);
    const fin = finDuCycle(ancre, maintenant);
    assert.ok(debut <= maintenant, `${maintenant.toISOString()} : début après`);
    assert.ok(fin > maintenant, `${maintenant.toISOString()} : fin avant`);
  }
});
