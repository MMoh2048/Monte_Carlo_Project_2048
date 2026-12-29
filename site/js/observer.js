/** Onglet Observer : regarder un agent jouer une partie enregistrée. */

import { Board } from "./board.js";
import { AGENTS, formatNumber, lastWatched, listExamples, loadGame, loadIndex } from "./data.js";
import { firstAppearances, replay } from "./game.js";
import { Player } from "./player.js";
import { wood } from "./wood.js";

const SPEEDS = [[4, "×1"], [16, "×4"], [50, "×12"]]; // coups par seconde
const LEAD = 22; // à l'ouverture, on commence quelques coups avant un moment intéressant

const TEMPLATE = `
  <div class="observer">
    <div class="board-frame"><canvas class="board"></canvas></div>
    <section class="panel" aria-label="Commandes de la partie">
      <div>
        <h1>Regarde un agent jouer</h1>
        <p data-id="sentence"></p>
      </div>
      <label class="field">Agent<select id="observer-agent"></select></label>
      <label class="field">Partie<select id="observer-game"></select></label>
      <div class="score-row">
        <div>Score<output data-id="score">0</output></div>
        <div data-id="count"></div>
      </div>
      <div class="timeline">
        <input id="observer-position" type="range" min="0" value="0" aria-label="Avancement de la partie">
        <div class="moments" data-id="moments"></div>
      </div>
      <div class="transport">
        <button class="button" data-id="previous" aria-label="Coup précédent">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h3v14H6zM20 5v14L10 12z"/></svg>
        </button>
        <button class="button main" data-id="play">Pause</button>
        <button class="button" data-id="next" aria-label="Coup suivant">
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M15 5h3v14h-3zM4 5v14l10-7z"/></svg>
        </button>
      </div>
      <div class="speeds" role="group" aria-label="Vitesse de lecture"><span>Vitesse</span></div>
      <a class="link-button" data-id="understand">Comprendre ce coup</a>
    </section>
  </div>`;

function sentence(agent) {
  if (agent === "random") return "Il tire chaque coup au hasard, sans réfléchir.";
  if (agent.startsWith("flat")) return "Avant chaque coup, il imagine 400 fins de partie.";
  return "Avant chaque coup, il explore 400 suites possibles.";
}

/**
 * Affiche l'onglet dans `container` et renvoie une fonction qui l'arrête.
 * `params` vient de l'adresse : [agent, graine, coup], tous facultatifs.
 */
export async function showObserver(container, params) {
  const index = await loadIndex();
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const agentSelect = container.querySelector("#observer-agent");
  const gameSelect = container.querySelector("#observer-game");
  const slider = container.querySelector("#observer-position");

  const board = new Board(container.querySelector(".board"), wood);
  const player = new Player(update);
  let request = 0; // numéro du dernier chargement demandé
  let stopped = false;

  function update(animate) {
    const { frame, position, last, playing, speed } = player;
    if (!frame) return;
    board.show(frame, animate ? Math.min(190, 700 / speed) : 0);
    part("score").textContent = formatNumber(frame.score);
    part("count").innerHTML = `Coup ${formatNumber(position)}<br>sur ${formatNumber(last)}`;
    slider.value = position;
    slider.setAttribute("aria-valuetext", `Coup ${position} sur ${last}`);
    part("play").textContent = playing ? "Pause" : position === last ? "Revoir" : "Lecture";
    container.querySelectorAll("[data-speed]").forEach((button) => {
      button.setAttribute("aria-pressed", Number(button.dataset.speed) === speed);
    });
    part("understand").href = `#comprendre/${agentSelect.value}/${gameSelect.value}/${position}`;
  }

  /** Les tuiles 1024 et plus, ou à défaut les trois plus grandes, puis la fin. */
  function showMoments(first) {
    const tiles = Object.keys(first).map(Number);
    const big = tiles.filter((tile) => tile >= 10);
    const shown = (big.length ? big : tiles.slice(-3)).slice(-3);
    const moments = [...shown.map((tile) => [String(2 ** tile), first[tile]]), ["Fin", player.last]];
    part("moments").replaceChildren(
      ...moments.map(([label, position]) => {
        const button = document.createElement("button");
        button.className = "button";
        button.textContent = label;
        button.setAttribute("aria-label", label === "Fin" ? "Aller à la fin" : `Première tuile ${label}`);
        button.addEventListener("click", () => player.seek(position));
        return button;
      }),
    );
  }

  /** Remplit la liste des parties d'un agent. */
  function listGames(agent) {
    const examples = listExamples(index.players[agent]);
    const chosen = new Set(examples.map(({ game }) => game.seed));
    const others = index.players[agent].games.filter((game) => !chosen.has(game.seed));
    const group = (label, items) => {
      const element = document.createElement("optgroup");
      element.label = label;
      element.append(...items.map(([text, game]) => new Option(`${text} : ${formatNumber(game.score)}`, game.seed)));
      return element;
    };
    gameSelect.replaceChildren(group("À voir d'abord", examples.map(({ label, game }) => [label, game])));
    if (others.length) {
      gameSelect.append(group("Les autres parties", others.map((game, i) => [`Partie ${i + 1}`, game])));
    }
  }

  /** `start` : numéro du coup, ou "highlight" pour commencer juste avant la première 2048. */
  async function open(start = 0, playing = true) {
    const current = ++request;
    player.stop();
    part("sentence").textContent = sentence(agentSelect.value);
    const game = await loadGame(agentSelect.value, gameSelect.value);
    if (current !== request || stopped) return; // une autre partie a été choisie entre-temps
    Object.assign(lastWatched, { agent: agentSelect.value, seed: game.seed });
    const frames = replay(game);
    const first = firstAppearances(frames);
    let position = start;
    if (start === "highlight") {
      position = Math.max(0, (first[11] ?? first[Math.max(...Object.keys(first))]) - LEAD);
    }
    slider.max = frames.length - 1;
    player.load(frames, position, playing && !matchMedia("(prefers-reduced-motion: reduce)").matches);
    showMoments(first);
  }

  // Listes et boutons
  const available = AGENTS.filter(({ key }) => index.players[key]?.games.length);
  agentSelect.append(...available.map(({ key, name }) => new Option(name, key)));
  container.querySelector(".speeds").append(
    ...SPEEDS.map(([speed, label]) => {
      const button = document.createElement("button");
      button.className = "button";
      button.dataset.speed = speed;
      button.textContent = label;
      button.addEventListener("click", () => player.setSpeed(speed));
      return button;
    }),
  );
  const reopen = () => open().catch(showLoadError);
  function showLoadError(error) {
    console.error(error);
    part("sentence").textContent = "Cette partie n'a pas pu être chargée. Choisis-en une autre.";
  }
  agentSelect.addEventListener("change", () => {
    listGames(agentSelect.value);
    reopen();
  });
  gameSelect.addEventListener("change", reopen);
  slider.addEventListener("input", () => player.seek(Number(slider.value)));
  part("previous").addEventListener("click", () => player.seek(player.position - 1));
  part("next").addEventListener("click", () => player.seek(player.position + 1, true));
  part("play").addEventListener("click", () => player.setPlaying(!player.playing));

  // Partie demandée dans l'adresse, sinon la partie médiane du premier agent
  const [agent, seed, position] = params;
  if (available.some(({ key }) => key === agent)) agentSelect.value = agent;
  listGames(agentSelect.value);
  const asked = [...gameSelect.options].some((option) => option.value === seed);
  if (asked) gameSelect.value = seed;
  const start = asked ? Math.max(0, parseInt(position, 10) || 0) : "highlight";
  open(start, !asked || !position).catch(showLoadError);

  return () => {
    stopped = true;
    player.stop();
    board.destroy();
  };
}
