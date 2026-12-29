/** Chargement des parties enregistrées dans site/data. */

export const AGENTS = [
  { key: "uct_chance_corner", name: "UCT nœuds de hasard, coin" },
  { key: "uct_chance_greedy", name: "UCT nœuds de hasard, glouton" },
  { key: "uct_chance", name: "UCT nœuds de hasard" },
  { key: "uct_naive", name: "UCT naïf" },
  { key: "flat_greedy", name: "Flat MC, glouton" },
  { key: "flat", name: "Flat MC" },
  { key: "flat_ucb", name: "Flat UCB" },
  { key: "random", name: "Aléatoire" },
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

export function agentName(key) {
  return AGENTS.find((agent) => agent.key === key).name;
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
