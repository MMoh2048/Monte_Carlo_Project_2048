/** La démonstration du cours sur Flat UCB : les notes qui décident de la prochaine simulation. */

import { reducedMotion } from "./board.js";
import { FlatUCB } from "./search.js";
import { BRANCHES } from "./tree.js";

const TOTAL = 400;
const PER_FRAME = 4;
const SCALE = 2.2; // note au bout de l'axe
const CONSTANTS = [0, 1]; // valeurs de c proposées

const TEMPLATE = `
  <div class="demo">
    <div class="demo-buttons" role="group" aria-label="Constante d'exploration">
      ${CONSTANTS.map((c) => `<button class="button" data-c="${c}">c = ${c}${c ? "" : ", sans bonus"}</button>`).join("")}
    </div>
    <div class="demo-rows">
      ${BRANCHES.map(({ action, name }) => `
        <div class="demo-row wide" data-action="${action}">
          <strong>${name}</strong>
          <span class="ucb-bar"><i class="ucb-mean"></i><i class="ucb-bonus"></i></span>
          <output></output>
        </div>`).join("")}
    </div>
    <p class="demo-legend"><span><i class="ucb-mean"></i>Moyenne, entre 0 et 1</span><span><i class="ucb-bonus"></i>Bonus d'exploration</span></p>
    <div class="demo-buttons">
      <button class="button" data-id="one">Une simulation</button>
      <button class="button" data-id="all">Aller jusqu'à ${TOTAL}</button>
      <button class="button" data-id="reset">Recommencer</button>
    </div>
    <p class="demo-text" data-id="text" aria-live="polite"></p>
  </div>`;

export function showUcbDemo(container, cells) {
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const nameOf = (action) => BRANCHES.find((branch) => branch.action === action).name;
  let c = 1;
  let agent = new FlatUCB(cells, c);
  let clock = 0;
  let running = false;

  function draw() {
    const done = agent.count >= TOTAL;
    const scores = agent.scores();
    const marked = done ? agent.best() : agent.next();
    agent.arms.forEach((arm, i) => {
      const row = container.querySelector(`[data-action="${arm.action}"]`);
      const { mean, bonus } = scores[i] ?? { mean: 0, bonus: 0 };
      row.classList.toggle("best", arm === marked);
      row.querySelector(".ucb-mean").style.width = `${(100 * mean) / SCALE}%`;
      row.querySelector(".ucb-bonus").style.width = `${(100 * Math.min(bonus, SCALE - mean)) / SCALE}%`;
      row.querySelector("output").textContent = `${arm.visits} sim.`;
    });
    container.querySelectorAll("[data-c]").forEach((button) => button.setAttribute("aria-pressed", Number(button.dataset.c) === c));
    part("one").disabled = part("all").disabled = done;
    part("reset").disabled = agent.count === 0;
    const name = nameOf(marked.action);
    part("text").textContent = running
      ? "Simulations en cours."
      : done
        ? `${TOTAL} simulations, dont ${marked.visits} pour ${name.toLowerCase()} : l'agent jouerait ${name.toLowerCase()}. Flat MC en aurait donné ${TOTAL / agent.arms.length} à chaque direction.`
        : agent.count < agent.arms.length
          ? `Chaque direction est d'abord essayée une fois. La prochaine est ${name.toLowerCase()}.`
          : `${name} a la barre la plus longue : la prochaine simulation est pour cette direction.`;
  }

  function stop() {
    cancelAnimationFrame(clock);
    running = false;
  }

  function restart() {
    stop();
    agent = new FlatUCB(cells, c);
    draw();
  }

  function runAll() {
    stop();
    const step = () => {
      const goal = reducedMotion.matches ? TOTAL : Math.min(TOTAL, agent.count + PER_FRAME);
      while (agent.count < goal) agent.step();
      running = agent.count < TOTAL;
      draw();
      if (running) clock = requestAnimationFrame(step);
    };
    step();
  }

  container.querySelectorAll("[data-c]").forEach((button) =>
    button.addEventListener("click", () => {
      c = Number(button.dataset.c);
      restart();
    }),
  );
  part("one").addEventListener("click", () => {
    stop();
    agent.step();
    draw();
  });
  part("all").addEventListener("click", runAll);
  part("reset").addEventListener("click", restart);
  draw();
  return stop;
}
