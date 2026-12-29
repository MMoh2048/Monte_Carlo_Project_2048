/** Les phrases de l'onglet Résultats doivent rester vraies si les chiffres changent. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { dotCloud, zoneWidth, ZONES } from "../js/charts.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));
const { e1, e2, e3, e4 } = read("results.json");
const { players } = read("index.json");
const find = (tests, a, b) => tests.find((row) => row.a === a && row.b === b);

test("l'arbre gagne à simulations égales, pas à temps égal", () => {
  const equalBudget = find(e1.tests, "uct_chance", "flat");
  assert.ok(equalBudget.wins > 0.5 && equalBudget.p < 0.05);
  for (const [a, b] of [["uct_chance", "flat"], ["flat_ucb", "flat"]]) {
    assert.ok(find(e4.tests, a, b).p >= 0.05);
  }
  assert.ok(find(e4.tests, "uct_chance", "uct_naive").p < 0.05);
});

test("aucune différence détectée entre c = 0,3, 1 et 1,4", () => {
  for (const [a, b] of [["c = 0,3", "c = 1"], ["c = 0,3", "c = 1,4"], ["c = 1", "c = 1,4"]]) {
    assert.ok(find(e2.tests, a, b).p >= 0.05);
  }
});

test("le rollout coin aide UCT et pénalise Flat MC", () => {
  const best = (agent) => [...e3.scores[agent]].sort((a, b) => b.mean - a.mean).map(({ rollout }) => rollout);
  assert.equal(best("uct_chance")[0], "corner");
  assert.equal(best("flat").at(-1), "corner");
});

test("le nuage contient toutes les parties de chaque agent", () => {
  for (const { all_scores: scores } of Object.values(players)) {
    assert.ok(Math.max(...scores) < zoneWidth(scores) * ZONES);
    const svg = dotCloud(scores, scores[0], 0);
    const dots = svg.match(/<path d="(M[^"]*)" fill="#5fb7c4"/)[1].match(/M/g).length;
    assert.equal(dots, scores.length - 1); // et le point doré
    assert.ok(!svg.includes("NaN"));
  }
});
