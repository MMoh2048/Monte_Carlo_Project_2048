/** Une simulation dans le navigateur, comme `simulate` et `uniform` de src/mc2048/rollouts.py. */

import { DOWN, LEFT, move, RIGHT, spawnTile, UP } from "./game.js";

/** Joue `action`, puis termine la partie au hasard. Renvoie les points gagnés, null si le coup est impossible. */
export function simulate(cells, action, random = Math.random) {
  const first = move(cells, action);
  if (!first.changed) return null;
  let points = first.reward;
  let board = spawnTile(first.cells, random).cells;
  for (;;) {
    // Un coup possible au hasard : on essaie les directions dans un ordre tiré au sort.
    const left = [LEFT, RIGHT, UP, DOWN];
    let result = null;
    while (left.length && !result?.changed) {
      result = move(board, left.splice(Math.floor(random() * left.length), 1)[0]);
    }
    if (!result.changed) return points;
    points += result.reward;
    board = spawnTile(result.cells, random).cells;
  }
}
