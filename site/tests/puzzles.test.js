/** « Devine le coup » : les grilles proposées et leurs explications. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { isOver, move } from "../js/game.js";
import { explain, findPuzzles, findReasons, pickPuzzle } from "../js/puzzles.js";

const AGENT = "uct_chance_corner";
const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));
const games = read("index.json").players[AGENT].games.map(({ seed }) => read(`games/${AGENT}/${seed}.json`));
const puzzles = games.map(findPuzzles);

test("chaque partie donne des grilles, avec un coup préféré net", () => {
  for (const list of puzzles) {
    assert.ok(list.length >= 20);
    for (const { cells, action, visits, answer } of list) {
      assert.equal(visits.reduce((a, b) => a + b), 400);
      assert.equal(Math.max(...visits), visits[action]);
      [0, 1, 2, 3].forEach((a) => assert.equal(visits[a] > 0, move(cells, a).changed));
      const { cells: moved } = move(cells, action);
      assert.equal(answer.cells.filter((tile, i) => tile !== moved[i]).length, 1); // la tuile apparue
    }
  }
});

// Vérifications refaites ici d'une autre façon que dans puzzles.js.
const count = (cells, value) => cells.filter((tile) => tile && 2 ** tile === value).length;
const corners = (cells) => [0, 3, 12, 15].map((i) => 2 ** cells[i]);
const number = (text) => Number(text.replace(/\D/g, ""));
const hasPair = (cells, value) =>
  cells.some((tile, i) => 2 ** tile === value && ((i % 4 < 3 && cells[i + 1] === tile) || (i < 12 && cells[i + 4] === tile)));
const best = (cells, depth) =>
  Math.max(0, ...[0, 1, 2, 3].map((a) => move(cells, a)).filter((r) => r.changed)
    .map((r) => r.reward + (depth > 1 ? best(r.cells, depth - 1) : 0)));

function checkReason(reason, cells, better, worse) {
  const [good, bad] = [move(cells, better), move(cells, worse)];
  let found;
  if ((found = reason.match(/finir la partie : (\d+)/))) {
    const empty = bad.cells.flatMap((tile, i) => (tile ? [] : [i]));
    assert.ok(empty.some((i) => [1, 2].some((tile) => isOver(bad.cells.with(i, tile)))));
  } else if ((found = reason.match(/sort le (\d+) de son coin/))) {
    assert.ok(corners(cells).includes(+found[1]) && !corners(bad.cells).includes(+found[1]));
  } else if ((found = reason.match(/empêche deux (\d+) de fusionner/))) {
    assert.ok(count(cells, +found[1]) >= 2 || good.reward >= 2 * found[1]);
    for (const a of [0, 1, 2, 3]) {
      const next = move(bad.cells, a).cells;
      assert.ok(count(next, 2 * found[1]) <= count(bad.cells, 2 * found[1]));
    }
  } else if ((found = reason.match(/^En (deux|trois) coups, .* rapporter (.+?) points, contre (.+?) pour/))) {
    const depth = found[1] === "deux" ? 1 : 2;
    assert.equal(number(found[2]), good.reward + best(good.cells, depth));
    assert.equal(number(found[3]), bad.reward + best(bad.cells, depth));
  } else if ((found = reason.match(/seule direction possible/))) {
    const empty = bad.cells.flatMap((tile, i) => (tile ? [] : [i]));
    const exits = (board) => [0, 1, 2, 3].filter((a) => move(board, a).changed).length;
    assert.ok(empty.some((i) => [1, 2].some((tile) => exits(bad.cells.with(i, tile)) <= 1)));
  } else if ((found = reason.match(/sépare le (\d+) et le (\d+)/))) {
    const distance = (board) => {
      const [i, j] = [+found[1], +found[2]].map((value) => board.indexOf(Math.log2(value)));
      return Math.abs((i % 4) - (j % 4)) + Math.abs((i >> 2) - (j >> 2));
    };
    assert.ok(distance(cells) === 1 && distance(bad.cells) > 1);
  } else if ((found = reason.match(/casse la rangée (\d+), (\d+), (\d+), (\d+)/))) {
    const values = found.slice(1).map(Number);
    assert.ok(values[0] === 2 ** Math.max(...cells) && values.every((value, k) => k === 0 || value < values[k - 1]));
  } else if ((found = reason.match(/met deux (\d+) côte à côte/))) {
    assert.ok(hasPair(good.cells, +found[1]) && !hasPair(bad.cells, +found[1]));
  } else if ((found = reason.match(/coince un (\d+)/))) {
    assert.ok(count(bad.cells, +found[1]) >= 1);
  } else if ((found = reason.match(/laisse (\d+) cases? vides?, contre (\d+)/))) {
    assert.equal(count(bad.cells.map((tile) => (tile ? 0 : 1)), 2), +found[1]);
    assert.equal(count(good.cells.map((tile) => (tile ? 0 : 1)), 2), +found[2]);
  } else {
    assert.match(reason, /paires? à fusionner, contre \d+ pour/);
  }
}

test("chaque raison donnée est vraie", () => {
  let reasons = 0;
  for (const { cells, action, visits } of puzzles.flat()) {
    for (const choice of [0, 1, 2, 3].filter((a) => visits[a] && a !== action)) {
      for (const reason of findReasons(cells, action, choice, "ton coup")) {
        assert.ok(!/undefined|NaN|Infinity/.test(reason), reason);
        checkReason(reason, cells, action, choice);
        reasons += 1;
      }
    }
  }
  assert.ok(reasons > 10000);
});

test("les phrases sur le bon coup sont vraies", () => {
  for (const puzzle of puzzles.flat()) {
    for (const choice of [0, 1, 2, 3].filter((a) => puzzle.visits[a])) {
      const { computed, details } = explain(puzzle, choice);
      assert.ok(details.length > 0 && !/undefined|NaN|Infinity/.test(computed + details.join("")));
      const after = move(puzzle.cells, puzzle.action);
      const text = details.join(" ");
      if (!text.startsWith("On remarque")) continue;
      const merge = text.match(/fusionne deux (\d+)/);
      if (merge) assert.ok(after.reward >= 2 * merge[1]);
      const pair = text.match(/met deux (\d+) côte à côte/);
      if (pair) assert.ok(hasPair(after.cells, +pair[1]));
      const kept = text.match(/garde le (\d+) dans son coin/);
      if (kept) assert.ok(corners(puzzle.cells).includes(+kept[1]) && corners(after.cells).includes(+kept[1]));
    }
  }
});

test("les quatre directions sortent", () => {
  const actions = new Set();
  for (let i = 0; i < 400; i++) actions.add(pickPuzzle(games[i % games.length]).action);
  assert.equal(actions.size, 4);
});
