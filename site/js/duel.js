/** Arène, mode duel : deux agents choisis par le visiteur jouent depuis la même grille. */

import { Board, reducedMotion } from "./board.js";
import { addSpeedButtons, AGENT_COLORS, arenaHeader, markSpeed, setAddress } from "./controls.js";
import { AGENTS, agentName, formatNumber, loadGame, loadIndex } from "./data.js";
import { replay } from "./game.js";
import { keys } from "./keys.js";
import { Player } from "./player.js";
import { commonGames } from "./tournament.js";

const SPEEDS = [[6, "×1"], [18, "×3"], [48, "×8"]]; // coups par seconde
const DEFAULT_AGENTS = ["flat", "uct_chance_corner"];

const side = (i, label) => `
  <section class="duel-side" data-id="side-${i}" style="--agent: ${AGENT_COLORS[i]}">
    <select id="duel-agent-${i}" aria-label="${label}"></select>
    <canvas class="board"></canvas>
    <div class="duel-score"><output data-id="score-${i}">0</output><span data-id="state-${i}"></span></div>
  </section>`;

const TEMPLATE = `
  <div class="arena duel">
    <div class="arena-top">${arenaHeader("duel")}</div>
    <div class="duel-table">
      ${side(0, "Agent de gauche")}
      <div class="duel-controls">
        <div>Coup<output data-id="move">0</output></div>
        <button class="button main" data-id="play">Pause</button>
        <div class="speeds" role="group" aria-label="Vitesse"></div>
        <button class="button" data-id="restart">Depuis le début</button>
        <button class="button" data-id="end">Voir la fin</button>
      </div>
      ${side(1, "Agent de droite")}
    </div>
    <section class="duel-record">
      <div>
        <h2 data-id="record"></h2>
        <p>Une touche par grille de départ, à la couleur du gagnant. Clique sur une touche pour voir ce duel.</p>
      </div>
      <div class="duel-games" data-id="games"></div>
    </section>
  </div>`;

/** `params` vient de l'adresse : [agent de gauche, agent de droite, graine], tous facultatifs. */
export async function showDuel(container, params) {
  const { players } = await loadIndex();
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const selects = [0, 1].map((i) => container.querySelector(`#duel-agent-${i}`));
  const boards = [...container.querySelectorAll(".board")].map((canvas, i) => new Board(canvas, keys(AGENT_COLORS[i])));
  const speeds = container.querySelector(".speeds");
  const player = new Player(update);
  player.speed = SPEEDS[1][0];

  const available = AGENTS.filter(({ key }) => players[key]?.games.length);
  const isAgent = (key) => available.some((agent) => agent.key === key);
  const agents = isAgent(params[0]) && isAgent(params[1]) && params[0] !== params[1] ? params.slice(0, 2) : [...DEFAULT_AGENTS];
  let games = commonGames(players, agents);
  let game = games.find(({ seed }) => String(seed) === params[2]) ?? games[0];
  let frames = null; // les images des deux parties
  let request = 0;
  let stopped = false;

  function update(animate) {
    if (!frames) return;
    const { position, last, playing, speed } = player;
    const over = position === last;
    frames.forEach((list, i) => {
      const end = list.length - 1;
      const move = Math.min(position, end);
      const wins = over && game.winner === i;
      boards[i].show(list[move], animate && position <= end ? 110 : 0);
      part(`score-${i}`).textContent = formatNumber(list[move].score);
      part(`state-${i}`).textContent = wins
        ? "Gagne le duel"
        : over && game.winner < 0
          ? "Égalité"
          : move === end
            ? `Partie finie, coup ${formatNumber(end)}`
            : "En jeu";
      part(`side-${i}`).classList.toggle("winner", wins);
    });
    part("move").textContent = formatNumber(position);
    part("play").textContent = playing ? "Pause" : over ? "Revoir" : "Lecture";
    markSpeed(speeds, speed);
  }

  /** Le titre, les listes d'agents et le bilan des duels. */
  function describe() {
    part("title").textContent = agents.map(agentName).join(" contre ");
    part("subtitle").textContent = "Même grille de départ pour les deux agents. Le meilleur score final gagne.";
    selects.forEach((select, i) => {
      const choices = available.filter(({ key }) => key !== agents[1 - i]);
      select.replaceChildren(...choices.map(({ key, name }) => new Option(name, key, false, key === agents[i])));
    });

    const wins = [0, 1].map((i) => games.filter(({ winner }) => winner === i).length);
    const ties = games.length - wins[0] - wins[1];
    const best = wins[0] >= wins[1] ? 0 : 1;
    const result =
      wins[0] === wins[1]
        ? `Autant de duels gagnés de chaque côté, sur ${games.length}`
        : `${agentName(agents[best])} gagne ${wins[best]} duels sur ${games.length}`;
    part("record").textContent = result + (ties ? `, ${ties} ${ties > 1 ? "égalités" : "égalité"}` : "");

    part("games").replaceChildren(
      ...games.map((candidate, i) => {
        const button = document.createElement("button");
        button.textContent = i + 1;
        if (candidate.winner >= 0) button.style.background = AGENT_COLORS[candidate.winner];
        const outcome = candidate.winner < 0 ? "égalité" : `gagné par ${agentName(agents[candidate.winner])}`;
        button.setAttribute("aria-label", `Duel ${i + 1}, ${outcome}`);
        button.setAttribute("aria-pressed", candidate === game);
        button.addEventListener("click", () => {
          game = candidate;
          open();
          part("games").children[i].focus({ preventScroll: true });
        });
        return button;
      }),
    );
  }

  async function open() {
    const current = ++request;
    player.stop();
    describe();
    setAddress(`#arene/duel/${agents.join("/")}/${game.seed}`);
    try {
      const loaded = await Promise.all(agents.map((agent) => loadGame(agent, game.seed)));
      if (current !== request || stopped) return; // un autre duel a été choisi entre-temps
      frames = loaded.map(replay);
      const longest = frames[0].length > frames[1].length ? frames[0] : frames[1];
      player.load(longest, 0, !reducedMotion.matches);
    } catch (error) {
      console.error(error);
      if (current === request) part("subtitle").textContent = "Ce duel n'a pas pu être chargé. Choisis-en un autre.";
    }
  }

  selects.forEach((select, i) =>
    select.addEventListener("change", () => {
      agents[i] = select.value;
      games = commonGames(players, agents);
      game = games.find(({ seed }) => seed === game.seed) ?? games[0];
      open();
    }),
  );
  addSpeedButtons(speeds, SPEEDS, (speed) => player.setSpeed(speed));
  part("play").addEventListener("click", () => player.setPlaying(!player.playing));
  part("restart").addEventListener("click", () => player.load(player.frames));
  part("end").addEventListener("click", () => player.seek(player.last));
  await open();

  return () => {
    stopped = true;
    player.stop();
    boards.forEach((board) => board.destroy());
  };
}
