/** « Devine le coup » : choix des grilles et phrases d'explication. Ce fichier ne dessine rien. */

import { formatNumber } from "./data.js";
import { DOWN, isOver, LEFT, move, replay, RIGHT, UP } from "./game.js";

export const DIRECTION_NAMES = { [LEFT]: "Gauche", [RIGHT]: "Droite", [UP]: "Haut", [DOWN]: "Bas" };
const ACTIONS = [LEFT, UP, DOWN, RIGHT];
const CLEAR = 1.4; // préférence nette : au moins 1,4 fois plus de simulations que le deuxième coup
const MIN_TILES = 8; // on évite les grilles presque vides

/** Les coups d'une partie où l'agent a une nette préférence parmi au moins trois coups possibles. */
export function findPuzzles(game) {
  const frames = replay(game);
  const puzzles = [];
  for (let i = 0; i < game.n_moves; i++) {
    const { cells } = frames[i];
    const visits = game.visits.slice(4 * i, 4 * i + 4);
    const points = game.points.slice(4 * i, 4 * i + 4);
    const action = parseInt(game.moves.slice(2 * i, 2 * i + 2), 16) >> 5;
    const others = ACTIONS.filter((a) => a !== action && visits[a] > 0);
    if (
      others.length >= 2 &&
      cells.filter(Boolean).length >= MIN_TILES &&
      others.every((a) => visits[action] >= CLEAR * visits[a] && points[action] >= points[a])
    ) {
      puzzles.push({ cells, action, visits, points, answer: frames[i + 1] });
    }
  }
  return puzzles;
}

/** Tire une grille : d'abord la direction, pour que les quatre sortent aussi souvent que possible. */
export function pickPuzzle(game, random = Math.random) {
  const puzzles = findPuzzles(game);
  const pick = (items) => items[Math.floor(random() * items.length)];
  const action = pick(ACTIONS.filter((a) => puzzles.some((puzzle) => puzzle.action === a)));
  return pick(puzzles.filter((puzzle) => puzzle.action === action));
}

const isCorner = (i) => [0, 3, 12, 15].includes(i);
const emptyCells = (cells) => cells.filter((tile) => tile === 0).length;

/** Vrai si la plus grande tuile, sans fusionner, est dans un coin après le coup. */
function keepsCorner(before, after) {
  const biggest = Math.max(...before);
  return Math.max(...after) === biggest && after.some((tile, i) => tile === biggest && isCorner(i));
}

/** Plus grande paire de tuiles égales et voisines, prête à fusionner au coup suivant. 0 s'il n'y en a pas. */
function biggestPair(cells) {
  const pairs = cells.filter(
    (tile, i) => tile && ((i % 4 < 3 && cells[i + 1] === tile) || (i < 12 && cells[i + 4] === tile)),
  );
  return Math.max(0, ...pairs);
}

/** Points que l'on peut gagner en `depth` coups de plus, sans compter les tuiles qui apparaissent. */
function bestGain(cells, depth) {
  if (depth === 0) return 0;
  const gains = ACTIONS.map((a) => move(cells, a))
    .filter(({ changed }) => changed)
    .map((result) => result.reward + bestGain(result.cells, depth - 1));
  return Math.max(0, ...gains);
}

/** Toutes les tuiles qui peuvent apparaître après un coup : la grille obtenue et sa probabilité. */
function nextBoards(cells) {
  const empty = cells.flatMap((tile, i) => (tile ? [] : [i]));
  return empty.flatMap((cell) =>
    [[1, 0.9], [2, 0.1]].map(([tile, chance]) => ({
      cells: cells.with(cell, tile),
      chance: chance / empty.length,
    })),
  );
}

/** Probabilité, sur la prochaine tuile, que la condition soit vraie. */
function risk(cells, condition) {
  return nextBoards(cells).reduce((total, next) => total + (condition(next.cells) ? next.chance : 0), 0);
}

const exits = (cells) => ACTIONS.filter((a) => move(cells, a).changed).length;

/** Les tuiles créées par une fusion pendant un coup. */
function mergedTiles({ cells, slides }) {
  const arrivals = Array(16).fill(0);
  for (const [, to] of slides) arrivals[to] += 1;
  return cells.filter((_, i) => arrivals[i] > 1);
}

/** Vrai si les deux plus grandes tuiles, toutes deux uniques, se touchent. */
function biggestTouch(cells, [first, second]) {
  const i = cells.indexOf(first);
  const j = cells.indexOf(second);
  return Math.abs((i % 4) - (j % 4)) + Math.abs((i >> 2) - (j >> 2)) === 1;
}

/** Les cases voisines d'une case. */
function neighbours(i) {
  const near = [];
  if (i % 4 > 0) near.push(i - 1);
  if (i % 4 < 3) near.push(i + 1);
  if (i > 3) near.push(i - 4);
  if (i < 12) near.push(i + 4);
  return near;
}

/** Une petite tuile (2, 4 ou 8) entourée seulement de tuiles au moins huit fois plus grandes. 0 si aucune. */
function trappedTile(cells) {
  return cells.find((tile, i) => tile > 0 && tile <= 3 && neighbours(i).every((j) => cells[j] >= tile + 3)) ?? 0;
}

const LINES = [0, 1, 2, 3].flatMap((k) => [
  [0, 1, 2, 3].map((i) => 4 * k + i),
  [0, 1, 2, 3].map((i) => 4 * i + k),
]);

/** Une rangée pleine du bord, rangée du plus grand au plus petit à partir de la plus grande tuile. */
function orderedLine(cells) {
  const biggest = Math.max(...cells);
  return LINES.filter((line) => isCorner(line[0]) && isCorner(line[3])) // les quatre bords
    .map((line) => line.map((i) => cells[i]))
    .map((tiles) => (tiles[0] < tiles[3] ? tiles.reverse() : tiles))
    .find((tiles) => tiles[0] === biggest && tiles.every((tile, k) => tile > 0 && (k === 0 || tile < tiles[k - 1])));
}

/** Nombre de paires de tuiles égales et voisines. */
const countPairs = (cells) =>
  cells.reduce((n, tile, i) => n + (tile > 0) * ((i % 4 < 3 && cells[i + 1] === tile) + (i < 12 && cells[i + 4] === tile)), 0);

/**
 * Pourquoi `worse` est moins bon que `better`, du plus grave au plus léger. Chaque raison est
 * calculée sur la grille en essayant les deux coups et leurs suites, jamais supposée.
 * `name` désigne le moins bon coup : « ton coup », ou une direction.
 */
export function findReasons(cells, better, worse, name) {
  const good = move(cells, better);
  const bad = move(cells, worse);
  const goodName = DIRECTION_NAMES[better].toLowerCase();
  const Name = name[0].toUpperCase() + name.slice(1);
  const percent = (value) => `${Math.max(1, Math.round(100 * value))}\u00a0%`;
  const reasons = [];

  // 1. La partie peut finir tout de suite.
  const death = risk(bad.cells, isOver);
  if (death > risk(good.cells, isOver)) {
    reasons.push(`Après ${name}, la prochaine tuile peut finir la partie : ${percent(death)} de risque.`);
  }

  // 2. La plus grande tuile quitte son coin.
  const biggest = Math.max(...cells);
  const wasCorner = cells.some((tile, i) => tile === biggest && isCorner(i));
  if (wasCorner && keepsCorner(cells, good.cells) && Math.max(...bad.cells) === biggest && !keepsCorner(cells, bad.cells)) {
    reasons.push(`${Name} sort le ${2 ** biggest} de son coin.`);
  }

  // 3. Une fusion n'est plus possible, même au coup suivant.
  const merged = Math.max(0, ...mergedTiles(good));
  const later = ACTIONS.flatMap((a) => mergedTiles(move(bad.cells, a)));
  if (merged >= 4 && !mergedTiles(bad).includes(merged) && !later.includes(merged)) {
    reasons.push(`${Name} empêche deux ${2 ** (merged - 1)} de fusionner : au coup suivant, ils ne peuvent plus se rejoindre.`);
  }

  // 4. Moins de points à gagner dans les deux ou trois prochains coups.
  for (const [depth, label] of [[1, "deux"], [2, "trois"]]) {
    const goodGain = good.reward + bestGain(good.cells, depth);
    const badGain = bad.reward + bestGain(bad.cells, depth);
    if (goodGain >= badGain + 16 && goodGain >= 1.3 * badGain) {
      reasons.push(`En ${label} coups, ${goodName} peut rapporter ${formatNumber(goodGain)} points, contre ${formatNumber(badGain)} pour ${name}.`);
      break;
    }
  }

  // 5. Le joueur peut se retrouver coincé.
  const isStuck = (next) => exits(next) <= 1;
  const stuck = risk(bad.cells, isStuck);
  if (!death && stuck > 0 && stuck > 1.5 * risk(good.cells, isStuck)) {
    reasons.push(`Après ${name}, il peut ne rester qu'une seule direction possible : ${percent(stuck)} de risque.`);
  }

  // 6. Les deux plus grandes tuiles s'éloignent.
  const [first, second, third] = [...cells].sort((a, b) => b - a);
  const alone = first > second && second > third;
  const kept = (after) => after.includes(first) && after.includes(second);
  if (alone && second >= 5 && kept(good.cells) && kept(bad.cells)) {
    const pair = [first, second];
    if (biggestTouch(cells, pair) && biggestTouch(good.cells, pair) && !biggestTouch(bad.cells, pair)) {
      reasons.push(`${Name} sépare le ${2 ** first} et le ${2 ** second}, les deux plus grandes tuiles.`);
    }
  }

  // 7. La grande rangée n'est plus en ordre.
  const line = orderedLine(cells);
  if (line && orderedLine(good.cells) && !orderedLine(bad.cells)) {
    reasons.push(`${Name} casse la rangée ${line.map((tile) => 2 ** tile).join(", ")}, qui était bien en ordre.`);
  }

  // 8. Une paire prête à fusionner, que l'autre coup ne prépare pas.
  const pair = biggestPair(good.cells);
  if (pair >= 4 && pair > biggestPair(cells) && pair > biggestPair(bad.cells)) {
    reasons.push(`${goodName[0].toUpperCase() + goodName.slice(1)} met deux ${2 ** pair} côte à côte, prêts à fusionner. Pas ${name}.`);
  }

  // 9. Une petite tuile coincée entre des grandes.
  const trapped = trappedTile(bad.cells);
  if (trapped && !trappedTile(good.cells) && !trappedTile(cells)) {
    reasons.push(`${Name} coince un ${2 ** trapped} entre des tuiles bien plus grandes : il sera difficile à fusionner.`);
  }

  // 10. Moins de place.
  const [goodRoom, badRoom] = [emptyCells(good.cells), emptyCells(bad.cells)];
  if (badRoom < goodRoom && badRoom <= 7) {
    reasons.push(`${Name} laisse ${badRoom} ${badRoom > 1 ? "cases vides" : "case vide"}, contre ${goodRoom} pour ${goodName}.`);
  }

  // 11. Moins de fusions en vue.
  const [goodPairs, badPairs] = [countPairs(good.cells), countPairs(bad.cells)];
  if (badPairs < goodPairs) {
    const left = badPairs ? `laisse ${badPairs} ${badPairs > 1 ? "paires" : "paire"}` : "ne laisse aucune paire";
    reasons.push(`${Name} ${left} à fusionner, contre ${goodPairs} pour ${goodName}.`);
  }
  return reasons;
}

/** Ce que l'on voit de bon dans le coup joué. Null si rien ne saute aux yeux. */
function findStrengths(cells, action, others) {
  const result = move(cells, action);
  const merged = mergedTiles(result);
  const biggest = Math.max(...cells);
  const facts = [];
  if (Math.max(0, ...merged) >= 5) facts.push(`fusionne deux ${2 ** (Math.max(...merged) - 1)}`);
  else if (merged.length > 1) facts.push(`fait ${merged.length} fusions d'un coup`);
  else if (merged.length === 1 && others.every((a) => move(cells, a).reward === 0)) {
    facts.push("est le seul à faire une fusion");
  } else if (others.every((a) => emptyCells(result.cells) > emptyCells(move(cells, a).cells))) {
    facts.push("libère le plus de cases");
  }
  const pair = biggestPair(result.cells);
  if (pair >= 4 && pair > biggestPair(cells)) facts.push(`met deux ${2 ** pair} côte à côte`);
  const wasCorner = cells.some((tile, i) => tile === biggest && isCorner(i));
  if (wasCorner && keepsCorner(cells, result.cells)) facts.push(`garde le ${2 ** biggest} dans son coin`);
  return facts.length ? `On remarque que ce coup ${facts.slice(0, 2).join(" et ")}.` : null;
}

/**
 * Les phrases affichées après la réponse. La première dit ce que l'agent a calculé. Les suivantes
 * disent ce que l'on voit sur la grille, sans prétendre que l'agent a raisonné ainsi.
 */
export function explain({ cells, action, visits, points }, choice) {
  const name = (a) => DIRECTION_NAMES[a].toLowerCase();
  const others = ACTIONS.filter((a) => a !== action && visits[a] > 0);
  const isRight = choice === action;
  // On compare avec le coup du joueur s'il s'est trompé, sinon avec le deuxième meilleur.
  const rival = isRight ? others.reduce((best, a) => (points[a] > points[best] ? a : best)) : choice;
  const rivalName = isRight ? name(rival) : "ton coup";
  const gap = points[action] - points[rival];
  const amount = `${formatNumber(gap)} ${gap > 1 ? "points" : "point"}`;

  const strengths = findStrengths(cells, action, others);
  const reasons = findReasons(cells, action, rival, rivalName);
  if (isRight) {
    return {
      computed: gap > 0
        ? `Dans ses simulations, ${name(action)} rapporte en moyenne ${amount} de plus que ${rivalName}.`
        : `Dans ses simulations, ${name(action)} et ${rivalName} rapportent presque autant.`,
      details: strengths
        ? [strengths]
        : reasons.length
          ? reasons.slice(0, 1)
          : ["Rien d'évident sur la grille : seules les simulations font la différence."],
    };
  }
  return {
    computed: gap > 0
      ? `Dans ses simulations, ton coup rapporte en moyenne ${amount} de moins que ${name(action)}.`
      : `Dans ses simulations, ton coup et ${name(action)} rapportent presque autant.`,
    details: reasons.length
      ? reasons.slice(0, 2)
      : [strengths ?? "L'écart ne se voit pas sur la grille : il apparaît plus loin dans les simulations."],
  };
}
