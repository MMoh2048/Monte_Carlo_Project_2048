/** Règles du tournoi : tirage au sort, points et déroulement. Ce fichier ne dessine rien. */

export const ROUNDS = [
  { name: "Huitièmes de finale", bestOf: 3 },
  { name: "Quarts de finale", bestOf: 3 },
  { name: "Demi-finales", bestOf: 3 },
  { name: "Finale", bestOf: 5 },
];
const BREAK = 60; // pause entre deux parties, comptée en coups

/** Générateur aléatoire à graine (mulberry32) : un même numéro redonne le même tournoi. */
function randomFrom(number) {
  let state = number >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** 0 si le premier score gagne, 1 si c'est le second, -1 en cas d'égalité. */
export function winnerOf([a, b]) {
  return a === b ? -1 : a > b ? 0 : 1;
}

/** Les parties que deux agents ont jouées depuis la même graine. */
export function commonGames(players, [a, b]) {
  return players[a].games.flatMap((first) => {
    const second = players[b].games.find(({ seed }) => seed === first.seed);
    if (!second) return [];
    const scores = [first.score, second.score];
    const length = Math.max(first.n_moves, second.n_moves);
    return [{ seed: first.seed, scores, length, winner: winnerOf(scores) }];
  });
}

/** Un match : on joue jusqu'à ce qu'un agent ait assez de points. Une égalité ne rapporte rien. */
function playMatch(players, agents, seeds, bestOf) {
  const available = new Map(commonGames(players, agents).map((game) => [game.seed, game]));
  const needed = (bestOf + 1) / 2;
  const points = [0, 0];
  const games = [];
  for (const seed of seeds) {
    if (Math.max(...points) === needed) break;
    const game = available.get(seed);
    if (!game) continue;
    games.push(game);
    if (game.winner >= 0) points[game.winner] += 1;
  }
  return { agents, games, points, bestOf, winner: agents[points[0] >= points[1] ? 0 : 1] };
}

/** Les 16 agents du tournoi : ni l'aléatoire, ni l'adversaire sans exploration de l'onglet Jouer. */
export const isCompetitor = (key) => key !== "random" && key !== "uct_chance_c0";

/** Tire au sort et joue tout un tournoi : une liste de matchs par tour. */
export function drawTournament(players, number) {
  const random = randomFrom(number);
  let seeds = shuffle(Object.values(players)[0].games.map(({ seed }) => seed), random);
  let remaining = shuffle(Object.keys(players).filter(isCompetitor), random);
  return ROUNDS.map(({ bestOf }) => {
    const matches = [];
    for (let i = 0; i < remaining.length; i += 2) {
      matches.push(playMatch(players, remaining.slice(i, i + 2), seeds, bestOf));
    }
    remaining = matches.map(({ winner }) => winner);
    // Le tour suivant prend des graines neuves : personne ne rejoue la même partie.
    seeds = seeds.slice(Math.max(...matches.map(({ games }) => games.length)));
    return matches;
  });
}

/**
 * Où en est un match après `elapsed` coups : partie en cours, coup, points déjà gagnés.
 * `gameOver` : la partie en cours est finie ; `finished` : le match entier est fini.
 */
export function matchState(match, elapsed) {
  const points = [0, 0];
  let start = 0;
  for (let i = 0; ; i++) {
    const game = match.games[i];
    const isLast = i === match.games.length - 1;
    const move = Math.min(game.length, Math.floor(elapsed - start));
    const gameOver = move === game.length;
    if (gameOver && game.winner >= 0) points[game.winner] += 1;
    if (isLast || elapsed < start + game.length + BREAK) {
      return { game: i, move, gameOver, points, finished: isLast && gameOver };
    }
    start += game.length + BREAK;
  }
}

/** Durée d'un match, en coups. */
export function matchLength(match) {
  return match.games.reduce((total, { length }) => total + length + BREAK, -BREAK);
}
