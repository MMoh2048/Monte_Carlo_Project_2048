/** La FAQ : liens valides et chiffres à jour. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { TOPICS } from "../js/faq-content.js";

const readText = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const answers = TOPICS.flatMap(({ questions }) => questions.map(([, answer]) => answer.join(" ")));

test("les liens mènent à de vrais onglets", () => {
  const tabs = [...readText("js/main.js").matchAll(/key: "(\w+)"/g)].map(([, key]) => key);
  const links = answers.flatMap((answer) => [...answer.matchAll(/href="#(\w+)/g)].map(([, key]) => key));
  assert.ok(links.length > 5);
  for (const link of links) assert.ok(tabs.includes(link), link);
});

test("les chiffres sont ceux des expériences", () => {
  const { e1, e2, e3 } = JSON.parse(readText("data/results.json"));
  const corner = e3.scores.uct_chance.find(({ rollout }) => rollout === "corner");
  const best = Math.max(...Object.values(e3.scores).flat().map(({ mean }) => mean));
  const text = answers.join(" ");
  assert.equal(corner.mean, best);
  assert.ok(text.includes(`${Math.floor(best / 1000)} ${best % 1000} points en moyenne sur ${corner.n} parties`));
  assert.ok(e1.scores.flat.every(({ n }) => n === 260) && e2.scores.every(({ n }) => n === 100));
});

test("le record des agents est 8192", () => {
  const { champion } = JSON.parse(readText("data/index.json"));
  const tiles = champion.map((seed) => JSON.parse(readText(`data/games/champion/${seed}.json`)).max_tile);
  assert.equal(Math.max(...tiles), 8192);
});
