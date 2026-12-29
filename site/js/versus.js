/**
 * Jouer contre un agent, ou contre le champion : l'adversaire est une partie enregistrée, depuis
 * la même grille de départ. Le champion rejoue l'une des meilleures parties des expériences.
 */

import { Board, reducedMotion } from "./board.js";
import { AGENT_COLORS, playHeader, setAddress } from "./controls.js";
import { agentName, formatNumber, loadGame, loadIndex } from "./data.js";
import { DOWN, isOver, LEFT, move, replay, RIGHT, spawnTile, UP } from "./game.js";
import { keys } from "./keys.js";
import { arrowButtons, listenMoves } from "./moves.js";

const LEVELS = {
  Facile: ["random"],
  Intermédiaire: ["uct_chance_c0"],
  Difficile: ["uct_naive", "flat", "flat_ucb", "flat_greedy"],
  Expert: ["uct_chance", "uct_chance_greedy", "uct_chance_corner"],
};
const DEFAULT_AGENT = "uct_chance_c0";
const CHAMPION = "champion"; // dossier de ses parties
const CHAMPION_COLORS = ["#ffb02e", "#ff6a55"];
const FAST = 180; // coups par seconde quand l'agent finit seul
const MAX_WAIT = 12; // en secondes : une très longue partie défile plus vite
const BIG_MERGE = 7; // à partir de 128, une fusion fait cracher les vannes du champion

const template = (isChampion, colors) => `
  <div class="arena duel versus">
    <div class="arena-top">${playHeader(isChampion ? "champion" : "contre")}</div>
    <div class="duel-table">
      <section class="duel-side" data-id="side-0" style="--agent: ${colors[0]}">
        <div class="you">Toi</div>
        <canvas class="board"></canvas>
        <div class="duel-score"><output data-id="score-0">0</output><span data-id="state-0"></span></div>
      </section>
      <div class="duel-controls">
        <div>Coup<output data-id="move">0</output></div>
        <div class="arrows">${arrowButtons()}</div>
        <button class="button main" data-id="new">Nouvelle partie</button>
        <button class="button" data-id="stop">Je m'arrête là</button>
      </div>
      <section class="duel-side" data-id="side-1" style="--agent: ${colors[1]}">
        ${isChampion ? '<div class="you">Le champion</div>' : '<select id="versus-agent" aria-label="Choisir l\'adversaire"></select>'}
        <canvas class="board"></canvas>
        <div class="duel-score"><output data-id="score-1">0</output><span data-id="state-1"></span></div>
      </section>
    </div>
  </div>`;

const saved = {}; // les parties en cours, retrouvées si on revient sur l'onglet

export async function showVersus(container, [asked], isChampion = false) {
  const { players, champion } = await loadIndex();
  const mode = isChampion ? "champion" : "contre";
  const colors = isChampion ? CHAMPION_COLORS : AGENT_COLORS;
  container.innerHTML = template(isChampion, colors);
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const select = container.querySelector("#versus-agent");
  const canvases = [...container.querySelectorAll(".board")];
  const boards = canvases.map((canvas, i) => new Board(canvas, keys(colors[i], isChampion ? "steam" : "control")));
  for (const [level, agents] of Object.entries(isChampion ? {} : LEVELS)) {
    const group = document.createElement("optgroup");
    group.label = level;
    group.append(...agents.map((key) => new Option(`${agentName(key)}, ${level.toLowerCase()}`, key)));
    select.append(group);
  }

  let game = null; // { agent, frames, you, moves, over, position }
  let clock = 0;
  let request = 0;

  function update(animate = false) {
    const { agent, frames, you, moves, over, position } = game;
    const last = frames.length - 1;
    const agentDone = position === last;
    const finished = over && agentDone;
    const theirs = frames[position];
    const gap = you.score - theirs.score;
    const name = isChampion ? "le champion" : agentName(agent);

    boards[0].show(you, animate ? 130 : 0);
    boards[1].show(theirs, animate && moves <= last ? 130 : 0);
    part("score-0").textContent = formatNumber(you.score);
    part("score-1").textContent = formatNumber(theirs.score);
    part("state-0").textContent = over ? "Partie finie" : "À toi";
    part("state-1").textContent = agentDone ? "Partie finie" : over ? "Termine sa partie" : "Attend ton coup";
    part("move").textContent = formatNumber(Math.max(moves, position));
    part("side-0").classList.toggle("winner", finished && gap > 0);
    part("side-1").classList.toggle("winner", finished && gap < 0);

    const title = !finished ? `Toi contre ${name}` : gap > 0 ? `Tu bats ${name}` : gap < 0 ? `${name[0].toUpperCase()}${name.slice(1)} gagne` : "Égalité";
    const subtitle = finished
      ? `Écart final : ${formatNumber(Math.abs(gap))} points.`
      : over
        ? "Ta partie est finie. Ton adversaire termine la sienne en accéléré."
        : agentDone
          ? "Ton adversaire a fini sa partie. Continue pour battre son score."
          : isChampion
            ? "Il rejoue l'une des trois meilleures parties du projet. Flèches du clavier, boutons ou glissement."
            : "Joue avec les flèches du clavier, les boutons ou en glissant. L'agent joue en même temps que toi.";
    if (part("title").textContent !== title) part("title").textContent = title;
    if (part("subtitle").textContent !== subtitle) part("subtitle").textContent = subtitle;

    container.querySelectorAll("[data-action]").forEach((button) => {
      button.disabled = over || !move(you.cells, Number(button.dataset.action)).changed;
    });
    part("stop").disabled = over;
  }

  function play(action) {
    if (!game || game.over) return;
    const result = move(game.you.cells, action);
    if (!result.changed) return;
    const { cells, spawned } = spawnTile(result.cells);
    game.you = { cells, spawned, slides: result.slides, score: game.you.score + result.reward };
    game.moves += 1;
    const merged = cells.some((tile, i) => tile >= BIG_MERGE && result.slides.filter(([, to]) => to === i).length > 1);
    if (isChampion && merged) dispatchEvent(new Event("big-merge"));
    game.position = Math.min(game.moves, game.frames.length - 1);
    if (isOver(cells)) finish(true);
    else update(true);
  }

  /** Le joueur a fini : l'agent termine sa partie en accéléré. */
  function finish(animate = false) {
    game.over = true;
    update(animate);
    const last = game.frames.length - 1;
    if (reducedMotion.matches) {
      game.position = last;
      update();
      return;
    }
    const from = game.position;
    const begin = performance.now();
    const speed = Math.max(FAST, (last - from) / MAX_WAIT);
    const step = (now) => {
      const position = Math.min(last, from + Math.floor((Math.max(0, now - begin) * speed) / 1000));
      if (position !== game.position) {
        game.position = position;
        update();
      }
      if (position < last) clock = requestAnimationFrame(step);
    };
    clock = requestAnimationFrame(step);
  }

  /** Nouvelle partie, depuis la grille de départ d'une partie de l'agent tirée au sort. */
  async function start() {
    const current = ++request;
    cancelAnimationFrame(clock);
    const agent = isChampion ? CHAMPION : select.value;
    if (!isChampion) setAddress(`#jouer/contre/${agent}`);
    const seeds = isChampion ? champion : players[agent].games.map((recorded) => recorded.seed);
    const seed = seeds[Math.floor(Math.random() * seeds.length)];
    try {
      const frames = replay(await loadGame(agent, seed));
      if (current !== request) return;
      game = saved[mode] = { agent, frames, you: frames[0], moves: 0, over: false, position: 0 };
      update();
    } catch (error) {
      console.error(error);
      if (current === request) part("subtitle").textContent = "Cette partie n'a pas pu être chargée. Choisis un autre adversaire.";
    }
  }

  select?.addEventListener("change", start);
  part("new").addEventListener("click", start);
  part("stop").addEventListener("click", () => finish());
  const stopListening = listenMoves(container, canvases[0], play);

  const isAgent = Object.values(LEVELS).flat().includes(asked);
  const previous = saved[mode];
  if (previous && !previous.over && (isChampion || !isAgent || asked === previous.agent)) {
    game = previous;
    if (!isChampion) {
      select.value = game.agent;
      setAddress(`#jouer/contre/${game.agent}`);
    }
    update();
  } else {
    if (!isChampion) select.value = isAgent ? asked : DEFAULT_AGENT;
    await start();
  }

  return () => {
    request += 1;
    cancelAnimationFrame(clock);
    stopListening();
    boards.forEach((board) => board.destroy());
  };
}
