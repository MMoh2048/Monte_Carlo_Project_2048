/** La démonstration du cours sur Flat MC : de vraies simulations, lancées par le visiteur. */

import { reducedMotion } from "./board.js";
import { formatNumber } from "./data.js";
import { simulate } from "./rollout.js";
import { BRANCHES } from "./tree.js";

const TOTAL = 100; // simulations par direction, comme pendant la vraie partie
const SCALE = 2000; // points au bout de l'axe : les rares parties au-delà sont dessinées au bord
const [LEFT, WIDTH, HEIGHT] = [8, 480, 46]; // début de l'axe, longueur, hauteur d'une ligne

const TEMPLATE = `
  <div class="demo">
    <div class="demo-rows">
      ${BRANCHES.map(({ action, name }) => `
        <div class="demo-row" data-action="${action}">
          <strong>${name}</strong>
          <svg viewBox="0 0 ${WIDTH + 2 * LEFT} ${HEIGHT}" aria-hidden="true">
            <path class="axis" d="M${LEFT} ${HEIGHT - 5}H${LEFT + WIDTH}"/><path class="dots"/><path class="mean"/>
          </svg>
          <output>–</output>
        </div>`).join("")}
    </div>
    <p class="demo-scale"><span>0 point</span><span>${formatNumber(SCALE)} et plus</span></p>
    <div class="demo-buttons">
      <button class="button" data-id="one">Une partie par direction</button>
      <button class="button" data-id="all">Aller jusqu'à ${TOTAL}</button>
      <button class="button" data-id="reset">Recommencer</button>
    </div>
    <p class="demo-text" data-id="text" aria-live="polite"></p>
  </div>`;

/** Installe la démonstration sur une grille. Renvoie une fonction qui l'arrête. */
export function showFlatDemo(container, cells) {
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  let results = {}; // points de chaque simulation, par action
  let count = 0;
  let clock = 0;
  let running = false; // pendant « Aller jusqu'à 100 »

  const mean = (points) => points.reduce((a, b) => a + b, 0) / points.length;
  const position = (points) => LEFT + (WIDTH * Math.min(points, SCALE)) / SCALE;

  function draw() {
    const means = BRANCHES.map(({ action }) => (count ? mean(results[action]) : 0));
    const best = means.indexOf(Math.max(...means));
    BRANCHES.forEach(({ action }, i) => {
      const row = container.querySelector(`[data-action="${action}"]`);
      row.classList.toggle("best", count > 0 && i === best);
      // Chaque partie est un point. La hauteur ne veut rien dire : elle évite les superpositions.
      row.querySelector(".dots").setAttribute("d", (results[action] ?? []).map((points, k) => {
        const y = 7 + ((k * 13) % 29);
        return `M${(position(points) - 3).toFixed(1)} ${y}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0`;
      }).join(""));
      row.querySelector(".mean").setAttribute("d", count ? `M${position(means[i]).toFixed(1)} 1V${HEIGHT - 1}` : "");
      row.querySelector("output").textContent = count ? formatNumber(Math.round(means[i])) : "–";
    });
    const name = BRANCHES[best].name.toLowerCase();
    part("one").disabled = part("all").disabled = count >= TOTAL;
    part("reset").disabled = count === 0;
    part("text").textContent =
      count === 0
        ? "Lance quelques parties : chaque point est le résultat d'une partie finie au hasard, le trait est la moyenne."
        : running
          ? "Simulations en cours."
          : count < TOTAL
          ? `${count} ${count > 1 ? "parties" : "partie"} par direction. ${BRANCHES[best].name} est en tête, mais l'ordre peut encore changer.`
          : `${TOTAL} parties par direction, ${4 * TOTAL} en tout. ${BRANCHES[best].name} a la meilleure moyenne : l'agent jouerait ${name}.`;
  }

  function add() {
    for (const { action } of BRANCHES) (results[action] ??= []).push(simulate(cells, action));
    count += 1;
  }

  function stop() {
    cancelAnimationFrame(clock);
    running = false;
  }

  function runAll() {
    stop();
    const step = () => {
      const goal = reducedMotion.matches ? TOTAL : count + 1;
      while (count < goal) add();
      running = count < TOTAL;
      draw();
      if (count < TOTAL) clock = requestAnimationFrame(step);
    };
    step();
  }

  part("one").addEventListener("click", () => {
    stop();
    add();
    draw();
  });
  part("all").addEventListener("click", runAll);
  part("reset").addEventListener("click", () => {
    stop();
    results = {};
    count = 0;
    draw();
  });
  draw();
  return stop;
}
