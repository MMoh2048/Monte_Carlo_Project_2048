/**
 * Règles du 2048 et relecture des parties enregistrées par experiments/record.py.
 *
 * Une grille est un tableau de 16 exposants, ligne par ligne : 0 pour une case vide,
 * 1 pour la tuile 2, 2 pour la tuile 4, 11 pour la tuile 2048.
 * Les actions ont les mêmes numéros que dans src/mc2048/game.py.
 */

export const LEFT = 0;
export const RIGHT = 1;
export const UP = 2;
export const DOWN = 3;

/** Les 4 cases de chaque rangée, en partant du bord vers lequel on pousse. */
const LANES = [LEFT, RIGHT, UP, DOWN].map((action) =>
  [0, 1, 2, 3].map((lane) =>
    [0, 1, 2, 3].map((k) => {
      if (action === LEFT) return 4 * lane + k;
      if (action === RIGHT) return 4 * lane + 3 - k;
      if (action === UP) return 4 * k + lane;
      return 4 * (3 - k) + lane;
    }),
  ),
);

/**
 * Joue un coup sans ajouter de tuile.
 * `slides` décrit les déplacements, pour l'animation : [case de départ, case d'arrivée, exposant].
 */
export function move(board, action) {
  const cells = Array(16).fill(0);
  const slides = [];
  let reward = 0;

  for (const lane of LANES[action]) {
    let next = 0; // prochaine case libre de la rangée
    let last = 0; // dernière tuile posée, 0 si elle ne peut plus fusionner
    for (const from of lane) {
      const tile = board[from];
      if (tile === 0) continue;
      if (tile === last) {
        const to = lane[next - 1];
        cells[to] = tile + 1;
        reward += 2 ** (tile + 1);
        slides.push([from, to, tile]);
        last = 0; // une tuile issue d'une fusion ne fusionne pas une seconde fois
      } else {
        const to = lane[next];
        cells[to] = tile;
        slides.push([from, to, tile]);
        last = tile;
        next += 1;
      }
    }
  }
  const changed = cells.some((tile, i) => tile !== board[i]);
  return { cells, slides, reward, changed };
}

/** Vrai si aucun coup n'est possible. */
export function isOver(cells) {
  return [LEFT, RIGHT, UP, DOWN].every((action) => !move(cells, action).changed);
}

/** Ajoute une tuile au hasard, comme dans game.py : un 2, ou un 4 une fois sur dix. */
export function spawnTile(board, random = Math.random) {
  const cells = [...board];
  const empty = cells.flatMap((tile, i) => (tile ? [] : [i]));
  const spawned = empty[Math.floor(random() * empty.length)];
  cells[spawned] = random() < 0.9 ? 1 : 2;
  return { cells, spawned };
}

/**
 * Reconstruit toute une partie. L'image i est la grille après i coups :
 * { cells, score, slides, spawned }. La première n'a ni déplacement ni tuile apparue.
 */
export function replay(game) {
  let cells = [...game.start].map((digit) => parseInt(digit, 16));
  let score = 0;
  const frames = [{ cells, score, slides: null, spawned: -1 }];

  for (let i = 0; i < game.moves.length; i += 2) {
    const code = parseInt(game.moves.slice(i, i + 2), 16);
    const result = move(cells, code >> 5);
    const spawned = (code & 31) >> 1;
    cells = result.cells;
    cells[spawned] = code & 1 ? 2 : 1; // bit de fin : 1 pour une tuile 4, 0 pour une tuile 2
    score += result.reward;
    frames.push({ cells, score, slides: result.slides, spawned });
  }
  return frames;
}

/** Première image où chaque tuile apparaît : { 10: 480, 11: 942 } pour 1024 puis 2048. */
export function firstAppearances(frames) {
  const first = {};
  frames.forEach((frame, i) => {
    for (const tile of frame.cells) if (tile && !(tile in first)) first[tile] = i;
  });
  return first;
}
