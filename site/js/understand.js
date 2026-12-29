/** Onglet Comprendre : ce que l'agent a calculé à un coup, et ce que feraient les autres. */

import { Board } from "./board.js";
import { hasCourse } from "./course-content.js";
import { showCourse } from "./course.js";
import { AGENTS, agentName, formatNumber, loadComparison, loadGame, loadIndex } from "./data.js";
import { firstAppearances, move, replay } from "./game.js";
import { BRANCHES, drawTree, methodIcon } from "./tree.js";
import { wood } from "./wood.js";

const PLAYED = "played"; // l'analyse faite pendant la partie, par l'agent qui jouait

const METHODS = [
  { key: "random", name: "Aléatoire",
    card: "Il ne simule rien : il tire une direction au sort.",
    detail: "Aucune simulation : une direction possible est tirée au sort." },
  { key: "flat", name: "Flat MC",
    card: "Il simule autant chaque direction, puis garde la meilleure moyenne.",
    detail: "400 simulations, réparties également entre les directions possibles." },
  { key: "flat_ucb", name: "Flat UCB",
    card: "Il simule davantage les directions qui semblent prometteuses.",
    detail: "400 simulations, données peu à peu aux directions qui rapportent le plus." },
  { key: "uct_naive", name: "UCT naïf",
    card: "Son arbre grandit : il explore aussi les coups suivants.",
    detail: "400 simulations dans un arbre qui regarde plusieurs coups en avance, mais qui ne retient qu'une seule tuile possible après chaque coup." },
  { key: "uct_chance", name: "UCT nœuds de hasard",
    card: "Le même arbre, avec un bourgeon pour chaque tuile qui peut apparaître.",
    detail: "400 simulations dans un arbre qui regarde plusieurs coups en avance et sépare les cas selon la tuile qui apparaît." },
];

const ROLLOUTS = {
  greedy: "Pendant les simulations, il préfère le coup qui rapporte le plus tout de suite.",
  corner: "Pendant les simulations, il pousse les tuiles vers le bas et la gauche.",
};

const TEMPLATE = `
  <div class="understand">
    <div class="understand-top">
      <div class="understand-game">
        <div class="board-frame"><canvas class="board"></canvas></div>
        <section class="panel" aria-label="Choix du coup">
          <p data-id="story"></p>
          <input id="understand-position" class="slider" type="range" min="0" value="0" aria-label="Coup à étudier">
          <div class="pair">
            <button class="button" data-id="previous">Coup précédent</button>
            <button class="button strong" data-id="next">Coup suivant</button>
          </div>
          <a class="link-button" data-id="watch">Regarder la partie</a>
        </section>
      </div>
      <section class="leaf-panel" aria-live="polite">
        <h1 data-id="title"></h1>
        <p class="lead" data-id="detail"></p>
        <div data-id="tree"></div>
        <div class="directions" data-id="directions"></div>
        <p class="legend" data-id="legend"></p>
      </section>
    </div>
    <h2 class="cards-title" data-id="cards-title"></h2>
    <div class="cards" role="group" aria-label="Choisir la méthode à comprendre" data-id="cards"></div>
  </div>`;

const BOOK = `
  <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C9.5 4.6 6.4 4.2 3 4.5V18c3.4-.3 6.5.1 9 2 2.5-1.9 5.6-2.3 9-2V4.5c-3.4-.3-6.5.1-9 2zM12 6.5V20"/></svg>`;

let address = "#comprendre"; // la dernière analyse affichée, pour y revenir depuis un cours

/** Lit l'analyse d'un coup : le coup choisi, puis simulations et points par action. */
function readAnalysis(source, position, action) {
  const slice = (values) => values?.slice(4 * position, 4 * position + 4);
  return { action, visits: slice(source.visits), points: slice(source.points) };
}

/**
 * Affiche l'onglet dans `container` et renvoie une fonction qui l'arrête.
 * `params` vient de l'adresse : [agent, graine, coup], tous facultatifs, ou [« cours », méthode].
 */
export async function showUnderstand(container, params) {
  if (params[0] === "cours" && hasCourse(params[1])) return showCourse(container, params[1], address);
  const index = await loadIndex();

  // Partie demandée dans l'adresse, sinon la partie médiane du premier agent
  let [agent, seed] = params;
  const isSaved = index.players[agent]?.games.some((game) => String(game.seed) === seed);
  if (!isSaved) {
    agent = AGENTS[0].key;
    seed = index.players[agent].examples.median;
  }
  const isExample = Object.values(index.players[agent].examples).includes(Number(seed));
  const [game, comparison] = await Promise.all([
    loadGame(agent, seed),
    isExample ? loadComparison(agent, seed).catch(() => null) : null,
  ]);
  const frames = replay(game);
  const last = game.n_moves - 1; // dernière décision
  const actionAt = (position) => parseInt(game.moves.slice(2 * position, 2 * position + 2), 16) >> 5;

  // Un participant en uniforme est déjà l'une des cinq méthodes : pas besoin d'une carte en plus.
  const { agent: method, rollout } = index.players[agent];
  const isPlain = rollout === null || rollout === "uniform";
  const own = METHODS.find(({ key }) => key === method);
  const cards = METHODS.map((card) => ({
    ...card,
    source: isPlain && card.key === method ? PLAYED : card.key,
  }));
  if (!isPlain) {
    cards.unshift({
      key: method, source: PLAYED, name: agentName(agent), card: "L'agent qui a joué cette partie.",
      detail: `${own.detail} ${ROLLOUTS[rollout]}`,
    });
  }
  const usable = cards.filter(({ source }) => source === PLAYED || comparison);

  let position;
  let chosen = cards.find(({ source }) => source === PLAYED);
  if (isSaved) {
    position = Math.max(0, Math.min(last, parseInt(params[2], 10) || 0));
  } else {
    position = Math.max(0, (firstAppearances(frames)[11] ?? last) - 20);
  }

  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const slider = container.querySelector("#understand-position");
  const board = new Board(container.querySelector(".board"), wood);
  slider.max = last;

  part("cards-title").textContent = comparison
    ? "Et sur la même grille, que ferait chaque méthode ?"
    : "Les autres méthodes se comparent sur les parties médiane, bonne et mauvaise de chaque agent.";
  part("cards").append(
    ...usable.map((card) => {
      const button = document.createElement("button");
      button.className = "card";
      button.innerHTML = `${methodIcon(card.key)}<strong>${card.name}</strong><span>${card.card}</span>`;
      button.addEventListener("click", () => {
        chosen = card;
        showAnalysis();
      });
      card.button = button;
      const cell = document.createElement("div"); // le lien ne peut pas être dans le bouton
      cell.className = "card-cell";
      cell.append(button);
      if (hasCourse(card.key)) {
        cell.insertAdjacentHTML("beforeend",
          `<a class="card-course" href="#comprendre/cours/${card.key}" title="Plus de détails" aria-label="Cours sur ${card.name}">${BOOK}</a>`);
      }
      return cell;
    }),
  );

  function showAnalysis() {
    const { action, visits, points } =
      chosen.source === PLAYED
        ? readAnalysis(game, position, actionAt(position))
        : readAnalysis(comparison[chosen.source], position, Number(comparison[chosen.source].actions[position]));
    const legal = isLegal(frames[position].cells);
    const nameOf = (wanted) => BRANCHES.find((branch) => branch.action === wanted).name.toLowerCase();

    part("title").textContent = `${chosen.name} choisit ${nameOf(action)}`;
    part("detail").textContent = chosen.detail;
    if (hasCourse(chosen.key)) {
      part("detail").insertAdjacentHTML("beforeend", ` <a href="#comprendre/cours/${chosen.key}">Lire le cours</a>`);
    }
    part("tree").innerHTML = drawTree(visits ?? [0, 1, 2, 3].map((a) => (a === action ? 3 : 0)), action);
    part("directions").innerHTML = BRANCHES.map(({ action: a, name }) => {
      let lines = ["impossible", ""];
      if (legal[a] && visits) {
        lines = [`${formatNumber(visits[a])} simulations`, `${formatNumber(points[a])} points`];
      } else if (legal[a]) {
        lines = [a === action ? "tirée au sort" : "possible", ""];
      }
      return `<div class="${a === action ? "chosen" : ""}"><strong>${name}</strong><span>${lines[0]}</span><span>${lines[1]}</span></div>`;
    }).join("");
    part("legend").textContent = visits
      ? "Une feuille vaut une simulation. La branche dorée est le coup choisi. Les points sont ceux que l'agent espère encore gagner, en moyenne."
      : "Pas de feuillage : cet agent ne fait aucune simulation.";
    for (const card of usable) card.button.setAttribute("aria-pressed", card === chosen);
  }

  function goTo(next, animate = false) {
    const target = Math.max(0, Math.min(last, next));
    const forward = animate && target === position + 1;
    position = target;
    board.show(frames[position], forward ? 200 : 0);
    slider.value = position;
    slider.setAttribute("aria-valuetext", `Coup ${position + 1} sur ${last + 1}`);
    part("previous").disabled = position === 0;
    part("next").disabled = position === last;
    const played = BRANCHES.find((branch) => branch.action === actionAt(position)).name.toLowerCase();
    part("story").innerHTML =
      `Partie jouée par <strong>${agentName(agent)}</strong>, coup ${formatNumber(position + 1)} sur ${formatNumber(last + 1)}. ` +
      `Il a joué <strong>${played}</strong>.`;
    const place = `${agent}/${seed}/${position}`;
    address = `#comprendre/${place}`;
    part("watch").href = `#observer/${place}`;
    history.replaceState(null, "", address); // le lien partagé ouvre le même coup
    showAnalysis();
  }

  slider.addEventListener("input", () => goTo(Number(slider.value)));
  part("previous").addEventListener("click", () => goTo(position - 1));
  part("next").addEventListener("click", () => goTo(position + 1, true));
  if (container.isConnected) goTo(position); // sinon, on a déjà changé d'onglet

  return () => board.destroy();
}

/** Pour chaque action, vrai si le coup change la grille. */
function isLegal(cells) {
  return [0, 1, 2, 3].map((action) => move(cells, action).changed);
}
