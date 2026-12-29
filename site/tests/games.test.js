/** Les parties enregistrées par Python doivent donner le même résultat en JavaScript. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { AGENTS } from "../js/data.js";
import { DOWN, isOver, LEFT, move, replay, spawnTile } from "../js/game.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));
const { players } = read("index.json");

for (const [agent, { games }] of Object.entries(players)) {
  test(`${agent} : ${games.length} parties rejouées`, () => {
    for (const { seed, score, max_tile, n_moves } of games) {
      const game = read(`games/${agent}/${seed}.json`);
      const frames = replay(game);
      const last = frames.at(-1);
      assert.equal(last.score, score, `graine ${seed}`);
      assert.equal(2 ** Math.max(...last.cells), max_tile);
      assert.equal(frames.length - 1, n_moves);
      assert.ok(isOver(last.cells), "partie non finie");
      if (game.visits) assert.equal(game.visits.length, 4 * n_moves);
    }
  });
}

test("une tuile fusionnée ne fusionne pas une seconde fois", () => {
  const row = [1, 1, 2, 0]; // 2 2 4 vide
  const { cells, reward } = move([...row, ...Array(12).fill(0)], LEFT);
  assert.deepEqual(cells.slice(0, 4), [2, 2, 0, 0]); // 4 4 vide vide
  assert.equal(reward, 4);
});

test("un coup qui ne change rien est signalé", () => {
  const board = [...Array(12).fill(0), 1, 2, 3, 4];
  assert.equal(move(board, DOWN).changed, false);
});

test("les cinq méthodes choisissent un coup possible sur chaque grille", () => {
  for (const { key: agent } of AGENTS) {
    for (const seed of Object.values(players[agent].examples)) {
      const frames = replay(read(`games/${agent}/${seed}.json`));
      const comparison = read(`compare/${agent}/${seed}.json`);
      assert.equal(Object.keys(comparison).length, 5);
      for (const { actions } of Object.values(comparison)) {
        assert.equal(actions.length, frames.length - 1);
        [...actions].forEach((action, i) => assert.ok(move(frames[i].cells, Number(action)).changed));
      }
    }
  }
});

test("une nouvelle tuile va dans une case vide, et vaut 4 une fois sur dix", () => {
  const board = [1, 0, 2, 3, ...Array(11).fill(4), 0];
  let fours = 0;
  for (let i = 0; i < 10000; i++) {
    const { cells, spawned } = spawnTile(board);
    assert.ok(spawned === 1 || spawned === 15);
    fours += cells[spawned] === 2;
  }
  assert.ok(fours > 850 && fours < 1150);
});

test("le champion joue trois parties de plus de 100 000 points", () => {
  const { champion } = read("index.json");
  assert.equal(new Set(champion).size, 3);
  for (const seed of champion) {
    const game = read(`games/champion/${seed}.json`);
    const { cells, score } = replay(game).at(-1);
    assert.ok(score > 100000 && score === game.score);
    assert.ok(isOver(cells));
  }
});
