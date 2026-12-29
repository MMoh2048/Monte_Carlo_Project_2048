/** Les simulations faites dans le navigateur pour les cours. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { move, replay } from "../js/game.js";
import { simulate } from "../js/rollout.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));

test("les simulations du navigateur donnent les mêmes moyennes que Python", () => {
  const game = read("games/flat/100010.json");
  const frames = replay(game);
  for (const position of [114, 150, 200]) {
    for (const action of [0, 1, 2, 3]) {
      const visits = game.visits[4 * position + action];
      if (!visits) continue;
      const scores = Array.from({ length: 1500 }, () => simulate(frames[position].cells, action));
      const mean = scores.reduce((a, b) => a + b) / scores.length;
      const variance = scores.reduce((a, b) => a + (b - mean) ** 2, 0) / scores.length;
      const error = Math.sqrt(variance / visits + variance / scores.length);
      assert.ok(Math.abs(mean - game.points[4 * position + action]) < 5 * error);
    }
  }
});

test("un coup impossible n'a pas de simulation", () => {
  const cells = [1, 0, 0, 0, ...Array(12).fill(0)];
  assert.equal(move(cells, 0).changed, false);
  assert.equal(simulate(cells, 0), null);
});

test("la démonstration de Flat MC retrouve presque toujours le coup de l'agent", () => {
  const { cells } = replay(read("games/flat/100010.json"))[114];
  let same = 0;
  for (let trial = 0; trial < 100; trial++) {
    const means = [0, 1, 2, 3].map((action) => {
      let total = 0;
      for (let i = 0; i < 100; i++) total += simulate(cells, action);
      return total;
    });
    same += means.indexOf(Math.max(...means)) === 2; // haut
  }
  assert.ok(same >= 95);
});
