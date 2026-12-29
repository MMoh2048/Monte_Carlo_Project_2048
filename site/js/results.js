/** Onglet Résultats : les expériences E1 à E4, puis une partie située parmi les 260 de son agent. */

import { dotCloud, gauge, hundredKeys, lineChart, ring, scopeChart, ZONES, zoneWidth } from "./charts.js";
import { AGENTS, agentName, formatNumber, lastWatched, loadIndex, loadResults } from "./data.js";

const METHODS = {
  uct_chance: { name: "UCT hasard", color: "#1fa79f" },
  flat: { name: "Flat MC", color: "#e8743f" },
  flat_ucb: { name: "Flat UCB", color: "#8f7ae6" },
  uct_naive: { name: "UCT naïf", color: "#c98a12" },
};
const ROLLOUTS = { uniform: "uniforme", greedy: "glouton", corner: "coin" };
const CHOSEN_C = 1;
const GAUGE_MAX = 60000;
const E4_RANGE = [20000, 50000]; // graduations du graphique de E4

const swatch = (color) => `<i class="swatch" style="background: ${color}"></i>`;

function template({ e1, e2, e3, e4 }) {
  const methods = Object.entries(METHODS);
  const duel = (tests, opponent) => tests.find(({ a, b }) => a === "uct_chance" && b === opponent).wins;
  const position = (score) => (100 * (score - E4_RANGE[0])) / (E4_RANGE[1] - E4_RANGE[0]);

  const keys = methods.map(([key, { name }]) => `
    <div>
      <div class="between"><strong>${name}</strong><b>${Math.round(100 * e1.rates[key]["2048"])} %</b></div>
      ${hundredKeys(name, e1.rates[key]["2048"], e1.rates[key]["4096"])}
    </div>`);

  const gauges = ["uct_chance", "flat"].map((key) => `
    <h3>${key === "flat" ? "Flat MC" : "UCT nœuds de hasard"}</h3>
    <div class="gauges">
      ${Object.entries(ROLLOUTS).map(([rollout, name]) => {
        const { mean } = e3.scores[key].find((row) => row.rollout === rollout);
        return `<div>${gauge(`${METHODS[key].name}, rollout ${name}`, mean, METHODS[key].color, GAUGE_MAX)}
          <b>${formatNumber(mean)}</b><span>${name}</span></div>`;
      }).join("")}
    </div>`);

  const intervals = methods.map(([key, { name, color }]) => {
    const { mean, low, high } = e4.scores.find(({ agent }) => agent === key);
    return `
      <div style="--color: ${color}">
        <div class="between"><strong>${name} <span>${ROLLOUTS[e4.rollouts[key]]}</span></strong><strong>${formatNumber(mean)}</strong></div>
        <div class="interval" role="img" aria-label="Intervalle à 95 % : de ${formatNumber(low)} à ${formatNumber(high)}">
          <i style="left: ${position(low)}%; width: ${position(high) - position(low)}%"></i><u style="left: ${position(mean)}%"></u>
        </div>
      </div>`;
  });

  const rings = [
    ["flat", "Contre Flat MC", "à 400 simulations", e1],
    ["flat", "Contre Flat MC", "à 20 ms, pas de différence détectée", e4],
    ["uct_naive", "Contre UCT naïf", "à 400 simulations", e1],
    ["uct_naive", "Contre UCT naïf", "à 20 ms", e4],
  ].map(([opponent, title, detail, { tests }]) => `
    <div>${ring(`${title}, ${detail}`, duel(tests, opponent), opponent === "flat" ? METHODS.flat.color : "#e0a63a")}
      <strong>${title}</strong><span>${detail}</span></div>`);

  return `
    <div class="results">
      <header>
        <h1>L'arbre gagne à simulations égales, pas à temps égal</h1>
        <p>Avec 400 simulations par coup, UCT nœuds de hasard bat Flat MC. Mais il réfléchit plus longtemps : quand chacun a 20 ms par coup, on ne détecte plus de différence.</p>
      </header>

      <section class="wide">
        <h2>Plus de simulations, meilleur score</h2>
        <p>Expérience E1. Score moyen, rollout uniforme, 260 parties par point.</p>
        <div class="chart e1" data-id="e1"></div>
        <div class="reading" data-id="e1-reading"></div>
      </section>

      <section class="narrow light">
        <h2>Sur 100 parties, combien atteignent 2048 ?</h2>
        <p>Expérience E1, 400 simulations par coup. Une touche vaut une partie sur cent.</p>
        <div class="keys">${keys.join("")}</div>
        <div class="reading">
          <span>${swatch("#ffffff")}4096 atteint</span><span>${swatch("#ff4fa8")}2048 atteint</span><span>${swatch("#0b262e")}Perdu avant</span>
        </div>
      </section>

      <section class="narrow">
        <h2>Il faut explorer, mais le réglage est souple</h2>
        <p>Expérience E2. Score moyen d'UCT nœuds de hasard selon la constante c, bande à 95 %, 100 parties par point.</p>
        <div class="chart scope">${scopeChart(e2.scores, CHOSEN_C)}</div>
        <p class="conclusion">Entre 0,3, 1 et 1,4, aucune différence détectée. Le projet retient <strong>c = 1</strong>.</p>
      </section>

      <section class="wide">
        <h2>Le rollout coin aide UCT, mais pénalise Flat MC</h2>
        <p>Expérience E3. Score moyen, 400 simulations par coup. Les cadrans vont de 0 à ${formatNumber(GAUGE_MAX)} points.</p>
        ${gauges.join("")}
      </section>

      <section class="half">
        <h2>À temps égal, trois agents se tiennent</h2>
        <p>Expérience E4, 20 ms par coup, 260 parties par agent. La barre est l'intervalle à 95 % de la moyenne.</p>
        <div class="intervals">
          ${intervals.join("")}
          <div class="between soft"><span>20 000</span><span>30 000</span><span>40 000</span><span>50 000</span></div>
        </div>
      </section>

      <section class="half light">
        <h2>En duel, l'avance de l'arbre fond</h2>
        <p>Part des duels gagnés par UCT nœuds de hasard. À 50 %, c'est l'égalité.</p>
        <div class="rings">${rings.join("")}</div>
      </section>

      <section class="full">
        <h2 data-id="cloud-title"></h2>
        <p data-id="cloud-text"></p>
        <label class="field">Agent<select id="results-agent"></select></label>
        <div class="chart cloud" data-id="cloud"></div>
        <div class="between"><p data-id="cloud-reading" class="conclusion"></p><a class="link-button" data-id="watch">Regarder cette partie</a></div>
      </section>
    </div>`;
}

export async function showResults(container) {
  const [{ players }, results] = await Promise.all([loadIndex(), loadResults()]);
  container.innerHTML = template(results);
  const part = (id) => container.querySelector(`[data-id="${id}"]`);

  // E1 : on lit les chiffres de la colonne survolée ou touchée.
  const budgets = results.e1.scores.flat.map((row) => row.n_simulations);
  const series = Object.entries(METHODS).map(([key, method]) => ({
    ...method,
    values: results.e1.scores[key].map(({ mean }) => mean),
  }));
  function readBudget(selected) {
    part("e1").innerHTML = lineChart(series, budgets.map((n) => `${n} simulations`), selected);
    part("e1-reading").innerHTML =
      `<strong>${budgets[selected]} simulations</strong>` +
      series.map(({ name, color, values }) => `<span>${swatch(color)}${name} ${formatNumber(values[selected])}</span>`).join("");
  }
  readBudget(budgets.length - 1);

  // Le nuage de points : la partie ouverte dans Observer, sinon la partie médiane de l'agent.
  const select = container.querySelector("#results-agent");
  select.append(...AGENTS.map(({ key, name }) => new Option(name, key)));
  if (lastWatched.agent) select.value = lastWatched.agent;
  let zone = -1;

  function showCloud(selected = null) {
    const agent = select.value;
    const { all_scores: scores, games, examples } = players[agent];
    const isWatched = lastWatched.agent === agent;
    const seed = isWatched ? lastWatched.seed : examples.median;
    const { score } = games.find((game) => game.seed === seed);
    const width = zoneWidth(scores);
    const own = Math.floor(score / width);
    zone = selected ?? own;

    const beaten = Math.round((100 * scores.filter((other) => other < score).length) / (scores.length - 1));
    part("cloud-title").textContent = isWatched
      ? `La partie que tu as regardée fait mieux que ${beaten} % des autres`
      : `${agentName(agent)} : ses ${scores.length} parties`;
    part("cloud-text").textContent =
      `Un point par partie de cet agent, ${scores.length} au total. ` +
      `Le point doré est ${isWatched ? "la partie ouverte dans Observer" : "une partie médiane, à regarder dans Observer"}.`;
    part("cloud").innerHTML = dotCloud(scores, score, zone);
    const count = scores.filter((other) => Math.floor(other / width) === zone).length;
    part("cloud-reading").textContent =
      `De ${formatNumber(zone * width)} à ${formatNumber((zone + 1) * width)} points : ` +
      `${count} ${count > 1 ? "parties" : "partie"}` +
      (zone === own ? `, dont le point doré, à ${formatNumber(score)} points.` : ".");
    part("watch").href = `#observer/${agent}/${seed}`;
  }
  showCloud();
  select.addEventListener("change", () => showCloud());

  /** Survol à la souris, ou appui sur un écran tactile. */
  function onPoint(event) {
    const column = event.target.closest("[data-column]");
    if (column) readBudget(Number(column.dataset.column));
    const target = event.target.closest("[data-zone]");
    if (target && Number(target.dataset.zone) !== zone) showCloud(Math.min(ZONES - 1, Number(target.dataset.zone)));
  }
  container.addEventListener("pointerover", onPoint);

  return () => container.removeEventListener("pointerover", onPoint);
}
