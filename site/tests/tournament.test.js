/** Le tournoi : tirage, points et déroulement, sur les vraies parties. */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { commonGames, drawTournament, matchLength, matchState, winnerOf } from "../js/tournament.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../data/${path}`, import.meta.url)));
const { players } = read("index.json");

test("2 000 tournois respectent les règles", () => {
  for (let number = 1; number <= 2000; number++) {
    const rounds = drawTournament(players, number);
    assert.deepEqual(rounds.map((matches) => matches.length), [8, 4, 2, 1]);
    assert.equal(new Set(rounds[0].flatMap(({ agents }) => agents)).size, 16);
    const played = new Set();
    rounds.forEach((matches, r) =>
      matches.forEach((match, m) => {
        const needed = r === 3 ? 3 : 2;
        assert.equal(Math.max(...match.points), needed);
        assert.ok(Math.min(...match.points) < needed);
        assert.equal(match.winner, match.agents[winnerOf(match.points)]);
        if (r) assert.deepEqual(match.agents, [2 * m, 2 * m + 1].map((i) => rounds[r - 1][i].winner));
        for (const { seed } of match.games) {
          for (const agent of match.agents) {
            assert.ok(!played.has(`${agent}/${seed}`), "un agent rejoue la même partie");
            played.add(`${agent}/${seed}`);
          }
        }
      }),
    );
  }
});

test("un même numéro redonne le même tournoi", () => {
  assert.deepEqual(drawTournament(players, 42), drawTournament(players, 42));
  assert.notDeepEqual(drawTournament(players, 42), drawTournament(players, 43));
});

test("le déroulement d'un match finit sur ses points", () => {
  for (const match of drawTournament(players, 7).flat()) {
    const length = matchLength(match);
    assert.deepEqual(matchState(match, 0), { game: 0, move: 0, gameOver: false, points: [0, 0], finished: false });
    assert.equal(matchState(match, length - 1).finished, false);
    for (const time of [length, Infinity]) {
      const state = matchState(match, time);
      assert.equal(state.finished, true);
      assert.deepEqual(state.points, match.points);
    }
  }
});

test("une même graine donne la même grille de départ à tous", () => {
  for (const { seed } of players.flat.games) {
    const starts = Object.keys(players).filter((key) => key !== "uct_chance_c0").map((key) => read(`games/${key}/${seed}.json`).start);
    assert.equal(new Set(starts).size, 1);
  }
});

test("une égalité n'a pas de gagnant", () => {
  assert.equal(winnerOf([10, 10]), -1);
  // Une vraie égalité existe dans les parties enregistrées.
  const tie = commonGames(players, ["flat", "flat_ucb"]).find(({ seed }) => seed === 100000);
  assert.equal(tie.winner, -1);
});
