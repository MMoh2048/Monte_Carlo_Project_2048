/** Les simulations dans le navigateur, comme `simulate` et `uniform` de src/mc2048/rollouts.py. */

import { DOWN, LEFT, move, RIGHT, spawnTile, UP } from "./game.js";

/** Termine la partie au hasard et renvoie les points gagnés. */
export function playToEnd(cells, random = Math.random) {
  let board = cells;
  let points = 0;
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

/** Joue `action`, puis termine la partie au hasard. Renvoie null si le coup est impossible. */
export function simulate(cells, action, random = Math.random) {
  const { cells: after, reward, changed } = move(cells, action);
  return changed ? reward + playToEnd(spawnTile(after, random).cells, random) : null;
}
