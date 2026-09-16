import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { champsRecus } from "./champs-recus";

const schema = z.object({
  slug: z.string(),
  budgetMensuelCents: z.number().int().default(0),
  features: z.array(z.string()).default([]),
  isPublic: z.boolean().default(true),
});

test("un corps partiel n'emporte pas les valeurs par défaut du schéma", () => {
  const brut = { slug: "pro" };
  const parsed = schema.partial().parse(brut);

  // Le piège : Zod 4 a rempli les défauts, alors qu'on n'a envoyé qu'un champ.
  assert.equal(parsed.budgetMensuelCents, 0);
  assert.deepEqual(parsed.features, []);

  assert.deepEqual(champsRecus(parsed, brut), { slug: "pro" });
});

test("les champs réellement envoyés sont conservés, convertis par Zod", () => {
  const brut = { slug: "pro", budgetMensuelCents: 8_000_000, isPublic: false };
  const parsed = schema.partial().parse(brut);

  assert.deepEqual(champsRecus(parsed, brut), {
    slug: "pro",
    budgetMensuelCents: 8_000_000,
    isPublic: false,
  });
});

test("une valeur nulle envoyée explicitement n'est pas un champ absent", () => {
  const avecNull = z.object({ badge: z.string().nullable() });
  const brut = { badge: null };
  assert.deepEqual(champsRecus(avecNull.parse(brut), brut), { badge: null });
});

test("un corps qui n'est pas un objet ne fait rien écrire", () => {
  assert.deepEqual(champsRecus({ slug: "pro" }, null), {});
  assert.deepEqual(champsRecus({ slug: "pro" }, "pro"), {});
});
