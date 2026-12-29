/** Les simulations faites dans le navigateur pour les cours. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { move, replay } from "../js/game.js";
import { COURSES } from "../js/course-content.js";
import { simulate } from "../js/rollout.js";
import { FlatUCB, NaiveTree } from "../js/search.js";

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

const EXAMPLE = replay(read("games/flat/100010.json"))[114].cells;

test("Flat UCB concentre ses simulations sur le meilleur coup", () => {
  let same = 0;
  for (let trial = 0; trial < 40; trial++) {
    const agent = new FlatUCB(EXAMPLE, 1);
    for (let i = 0; i < 400; i++) agent.step();
    assert.equal(agent.arms.reduce((sum, { visits }) => sum + visits, 0), 400);
    same += agent.best().action === 2 && agent.best().visits > 100;
  }
  assert.ok(same >= 34);
});

test("l'arbre d'UCT naïf garde des comptes justes", () => {
  const tree = new NaiveTree(EXAMPLE, 1);
  for (let i = 0; i < 400; i++) tree.step();
  assert.equal(tree.root.visits, 400);
  const check = (node) => {
    // Une visite pour la création de la grille, puis une par passage vers un enfant.
    const below = node.children.reduce((sum, child) => sum + child.visits, 0);
    if (node.children.length) assert.equal(node.visits, below + (node.parent ? 1 : 0));
    assert.equal(new Set(node.children.map(({ action }) => action)).size, node.children.length);
    node.children.forEach(check);
  };
  check(tree.root);
});

test("ce que disent les cours sur E1 et E4 est vrai", () => {
  const { e1, e4 } = read("results.json");
  const at400 = (method) => e1.scores[method].find((row) => row.n_simulations === 400).mean;
  assert.ok(at400("uct_naive") < at400("flat"));
  assert.ok(at400("uct_chance") > Math.max(at400("flat"), at400("flat_ucb"), at400("uct_naive")));
  const find = (tests, a, b) => tests.find((row) => row.a === a && row.b === b);
  assert.ok(find(e1.tests, "flat_ucb", "flat").p >= 0.05);
  assert.ok(find(e1.tests, "uct_chance", "flat").p < 0.05);
  assert.ok(find(e4.tests, "uct_chance", "flat").p >= 0.05);
  assert.deepEqual(COURSES.map(({ key }) => key), ["flat", "flat_ucb", "uct_naive", "uct_chance"]);
});
