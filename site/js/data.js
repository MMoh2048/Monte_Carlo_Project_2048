/** Chargement des parties enregistrées dans site/data. */

// `short` et `detail` : le nom sur deux lignes, là où la place manque.
export const AGENTS = [
  { key: "uct_chance_corner", name: "UCT nœuds de hasard, coin", short: "UCT hasard", detail: "coin" },
  { key: "uct_chance_greedy", name: "UCT nœuds de hasard, glouton", short: "UCT hasard", detail: "glouton" },
  { key: "uct_chance", name: "UCT nœuds de hasard", short: "UCT hasard", detail: "N = 400" },
  { key: "uct_naive", name: "UCT naïf", short: "UCT naïf", detail: "N = 400" },
  { key: "flat_greedy", name: "Flat MC, glouton", short: "Flat MC", detail: "glouton" },
  { key: "flat", name: "Flat MC", short: "Flat MC", detail: "N = 400" },
  { key: "flat_ucb", name: "Flat UCB", short: "Flat UCB", detail: "N = 400" },
  { key: "random", name: "Aléatoire", short: "Aléatoire", detail: "" },
];

/** Les réglages qui complètent le tournoi. Ils n'apparaissent pas dans les autres onglets. */
const TOURNAMENT_ONLY = [
  { key: "flat_corner", name: "Flat MC, coin", short: "Flat MC", detail: "coin" },
  { key: "uct_chance_100", name: "UCT nœuds de hasard, N = 100", short: "UCT hasard", detail: "N = 100" },
  { key: "uct_naive_100", name: "UCT naïf, N = 100", short: "UCT naïf", detail: "N = 100" },
  { key: "flat_100", name: "Flat MC, N = 100", short: "Flat MC", detail: "N = 100" },
  { key: "flat_ucb_100", name: "Flat UCB, N = 100", short: "Flat UCB", detail: "N = 100" },
  { key: "uct_chance_40", name: "UCT nœuds de hasard, N = 40", short: "UCT hasard", detail: "N = 40" },
  { key: "uct_naive_40", name: "UCT naïf, N = 40", short: "UCT naïf", detail: "N = 40" },
  { key: "flat_40", name: "Flat MC, N = 40", short: "Flat MC", detail: "N = 40" },
  { key: "flat_ucb_40", name: "Flat UCB, N = 40", short: "Flat UCB", detail: "N = 40" },
];

/** Une partie de E2 sans exploration : l'adversaire intermédiaire de l'onglet Jouer. */
const INTERMEDIATE = [
  { key: "uct_chance_c0", name: "UCT sans exploration", short: "UCT hasard", detail: "c = 0" },
];

async function loadJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} : erreur ${response.status}`);
  return response.json();
}

let index = null;

/** La liste des parties, chargée une seule fois. */
export function loadIndex() {
  index ??= loadJson("data/index.json").catch((error) => {
    index = null; // permet de réessayer
    throw error;
  });
  return index;
}

export function loadGame(agent, seed) {
  return loadJson(`data/games/${agent}/${seed}.json`);
}

/** Ce que les cinq méthodes joueraient à chaque coup d'une partie mise en avant. */
export function loadComparison(agent, seed) {
  return loadJson(`data/compare/${agent}/${seed}.json`);
}

/** Les chiffres de E1 à E4, calculés par analysis/export_site.py. */
export function loadResults() {
  return loadJson("data/results.json");
}

/** La dernière partie ouverte dans Observer, située parmi les autres dans Résultats. */
export const lastWatched = { agent: null, seed: null };

export function findAgent(key) {
  return [...AGENTS, ...TOURNAMENT_ONLY, ...INTERMEDIATE].find((agent) => agent.key === key);
}

export function agentName(key) {
  return findAgent(key).name;
}

/** 36348 devient « 36 348 ». */
export function formatNumber(number) {
  return number.toLocaleString("fr-FR");
}

const EXAMPLE_LABELS = { median: "Partie médiane", good: "Bonne partie", bad: "Mauvaise partie" };

/** Les parties mises en avant, choisies par experiments/record.py. */
export function listExamples(player) {
  return Object.entries(EXAMPLE_LABELS)
    .map(([name, label]) => ({ label, game: player.games.find(({ seed }) => seed === player.examples[name]) }))
    .filter(({ game }) => game);
}
