/** La démonstration du cours sur UCT nœuds de hasard : les tuiles vues après un même coup. */

import { move, spawnTile } from "./game.js";
import { BRANCHES } from "./tree.js";

const SIDES = [["naive", "UCT naïf"], ["chance", "UCT nœuds de hasard"]];

const TEMPLATE = `
  <div class="demo">
    <div class="tile-sides">
      ${SIDES.map(([key, name]) => `<div><strong>${name}</strong><div class="tile-grid" data-id="${key}"></div><p data-id="${key}-text"></p></div>`).join("")}
    </div>
    <div class="demo-buttons">
      <button class="button" data-add="1">Passer une fois</button>
      <button class="button" data-add="100">Passer 100 fois</button>
      <button class="button" data-id="reset">Recommencer</button>
    </div>
    <p class="demo-text" data-id="text" aria-live="polite"></p>
  </div>`;

/** `action` : le coup que l'on rejoue à chaque passage. */
export function showTileDemo(container, cells, action) {
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const { cells: after } = move(cells, action);
  const possible = 2 * after.filter((tile) => tile === 0).length; // un 2 ou un 4 par case vide
  const moveName = BRANCHES.find((branch) => branch.action === action).name.toLowerCase();
  let seen, count;

  function draw() {
    for (const [key] of SIDES) {
      const grids = seen[key];
      part(key).innerHTML = after.map((tile, i) => {
        if (tile) return `<span class="fixed">${2 ** tile}</span>`;
        const lines = [1, 2].filter((value) => grids.has(`${i}/${value}`))
          .map((value) => `<b>${2 ** value}<small> ×${grids.get(`${i}/${value}`)}</small></b>`);
        return `<span${lines.length ? ' class="seen"' : ""}>${lines.join("")}</span>`;
      }).join("");
      part(`${key}-text`).textContent = `${grids.size} ${grids.size > 1 ? "grilles connues" : "grille connue"} sur ${possible}`;
    }
    part("reset").disabled = count === 0;
    part("text").textContent = count === 0
      ? `L'agent vient de choisir ${moveName}. Que se passe-t-il à chaque fois qu'il repasse par ce coup ?`
      : `${count} ${count > 1 ? "passages" : "passage"} par ${moveName}. UCT naïf a gardé la première tuile tirée. UCT nœuds de hasard en tire une nouvelle à chaque passage.`;
  }

  function pass(times) {
    for (let i = 0; i < times; i++) {
      const { cells: next, spawned } = spawnTile(after);
      const key = `${spawned}/${next[spawned]}`;
      seen.chance.set(key, (seen.chance.get(key) ?? 0) + 1);
      const frozen = seen.naive.keys().next().value ?? key;
      seen.naive.set(frozen, (seen.naive.get(frozen) ?? 0) + 1);
    }
    count += times;
    draw();
  }

  function restart() {
    seen = { naive: new Map(), chance: new Map() };
    count = 0;
    draw();
  }

  container.querySelectorAll("[data-add]").forEach((button) =>
    button.addEventListener("click", () => pass(Number(button.dataset.add))),
  );
  part("reset").addEventListener("click", restart);
  restart();
  return () => {};
}
