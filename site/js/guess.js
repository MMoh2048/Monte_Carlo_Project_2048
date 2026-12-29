/** Jouer, « Devine le coup » : dix grilles tirées des parties enregistrées. */

import { Board } from "./board.js";
import { AGENT_COLORS, playHeader } from "./controls.js";
import { agentName, loadGame, loadIndex } from "./data.js";
import { DOWN, LEFT, RIGHT, UP } from "./game.js";
import { keys } from "./keys.js";
import { arrowButtons, listenMoves } from "./moves.js";
import { DIRECTION_NAMES, explain, pickPuzzle } from "./puzzles.js";

const AGENT = "uct_chance_corner"; // le meilleur agent du projet
const LENGTH = 10;

const TEMPLATE = `
  <div class="arena guess">
    <div class="arena-top">${playHeader("devine")}</div>
    <div class="guess-table">
      <div class="guess-board"><canvas class="board"></canvas>${arrowButtons()}</div>
      <section class="guess-panel">
        <div class="tokens" role="img" data-id="tokens">${"<i></i>".repeat(LENGTH)}</div>
        <div class="guess-text" data-id="text" aria-live="polite"></div>
        <button class="button main" data-id="next" hidden></button>
      </section>
    </div>
  </div>`;

const QUESTION = `
  <h2>À toi de deviner</h2>
  <p>L'agent a fait 400 simulations avant de se décider. Il avait une nette préférence.</p>`;

function answerText(puzzle, choice) {
  const { action, visits } = puzzle;
  const name = DIRECTION_NAMES[action].toLowerCase();
  const { computed, details } = explain(puzzle, choice);
  const bars = [LEFT, UP, DOWN, RIGHT].map((a) => {
    const who = a === action && a === choice ? ", vous deux" : a === action ? ", l'agent" : a === choice ? ", toi" : "";
    return `
      <div${a === action ? ' class="chosen"' : ""}>
        <strong>${DIRECTION_NAMES[a]}</strong>
        <span class="bar"><i style="width: ${visits[a] / 4}%"></i></span>
        <span>${visits[a] ? visits[a] + who : "impossible"}</span>
      </div>`;
  });
  return `
    <h2>${choice === action ? `Bien vu, il a joué ${name}` : `Il a plutôt joué ${name}`}</h2>
    <div class="guess-bars"><p>Simulations de l'agent par direction, sur 400</p>${bars.join("")}</div>
    <p>${computed}</p>
    ${choice === action ? "" : "<h3>Pourquoi ton coup est moins bon</h3>"}
    ${details.map((detail) => `<p>${detail}</p>`).join("")}`;
}

export async function showGuess(container) {
  const { players } = await loadIndex();
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const canvas = container.querySelector(".board");
  const board = new Board(canvas, keys(AGENT_COLORS[0]));
  part("title").textContent = "Devine le coup";

  let puzzles = []; // promesses : les grilles se chargent une par une
  let seeds = [];
  let results = []; // true ou false par grille
  let number = 0;
  let puzzle = null; // la grille affichée, quand on peut répondre
  let choice = null;
  let stopped = false;

  /** Une partie différente par grille. La suivante est chargée à l'avance. */
  function load(i) {
    puzzles[i] ??= loadGame(AGENT, seeds[i]).then((game) => pickPuzzle(game));
    return puzzles[i];
  }

  function update() {
    const done = number === LENGTH;
    const answered = choice !== null;
    part("subtitle").textContent = done
      ? "La série est finie."
      : `Que jouerait ${agentName(AGENT)} sur cette grille ? Flèches du clavier, boutons ou glissement.`;
    part("tokens").setAttribute("aria-label", `Grille ${Math.min(number + 1, LENGTH)} sur ${LENGTH}, ${results.filter(Boolean).length} trouvées`);
    [...part("tokens").children].forEach((token, i) => {
      token.className = i in results ? (results[i] ? "right" : "wrong") : "";
      token.textContent = i in results ? (results[i] ? "✓" : "×") : "";
      token.classList.toggle("current", i === number);
    });
    container.querySelectorAll("[data-action]").forEach((button) => {
      const action = Number(button.dataset.action);
      button.disabled = done || answered || !puzzle?.visits[action];
      button.classList.toggle("right", answered && action === puzzle.action);
      button.classList.toggle("wrong", answered && action === choice && action !== puzzle.action);
    });
    part("next").hidden = !answered && !done;
    part("next").textContent = done ? `Jouer ${LENGTH} autres grilles` : number === LENGTH - 1 ? "Voir mon score" : "Grille suivante";
  }

  async function ask() {
    puzzle = null;
    choice = null;
    part("text").innerHTML = QUESTION;
    update();
    const asked = puzzles;
    try {
      const loaded = await load(number);
      if (stopped || asked !== puzzles) return;
      puzzle = loaded;
      board.show({ cells: puzzle.cells });
      update();
      if (number + 1 < LENGTH) load(number + 1).catch(() => delete asked[number + 1]);
    } catch (error) {
      console.error(error);
      if (!stopped) part("text").innerHTML = "<h2>Cette grille n'a pas pu être chargée</h2><p>Recharge la page pour réessayer.</p>";
    }
  }

  function start() {
    const left = players[AGENT].games.map(({ seed }) => seed);
    seeds = Array.from({ length: LENGTH }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
    puzzles = [];
    results = [];
    number = 0;
    ask();
  }

  function answer(action) {
    if (!puzzle || choice !== null || !puzzle.visits[action]) return;
    choice = action;
    results[number] = action === puzzle.action;
    board.show(puzzle.answer, 380);
    part("text").innerHTML = answerText(puzzle, choice);
    update();
    part("next").focus({ preventScroll: true });
  }

  function showTotal() {
    puzzle = null;
    choice = null;
    const total = results.filter(Boolean).length;
    part("text").innerHTML = `
      <div class="total">${total} sur ${LENGTH}</div>
      <h2>${total > 1 ? "coups" : "coup"} comme ${agentName(AGENT)}</h2>
      <p>Ce score mesure ton accord avec l'agent. Parfois, un autre coup est presque aussi bon.</p>`;
    update();
  }

  part("next").addEventListener("click", () => {
    if (number === LENGTH) return start();
    number += 1;
    if (number === LENGTH) showTotal();
    else ask();
  });
  const stopListening = listenMoves(container, canvas, answer);
  start();

  return () => {
    stopped = true;
    stopListening();
    board.destroy();
  };
}
