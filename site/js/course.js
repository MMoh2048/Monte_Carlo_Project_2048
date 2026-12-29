/** Les cours de l'onglet Comprendre : une page courte par algorithme, sur la même vraie grille. */

import { Board } from "./board.js";
import { COURSES } from "./course-content.js";
import { formatNumber, loadGame, loadResults } from "./data.js";
import { showFlatDemo } from "./flat-demo.js";
import { replay } from "./game.js";
import { showTileDemo } from "./tile-demo.js";
import { BRANCHES, methodIcon } from "./tree.js";
import { showTreeDemo } from "./tree-demo.js";
import { showUcbDemo } from "./ucb-demo.js";
import { wood } from "./wood.js";

/** La grille d'exemple : une vraie décision de Flat MC, choisie parce que l'écart y est net. */
const EXAMPLE = { agent: "flat", seed: 100010, position: 114 };

const DEMOS = { flat: showFlatDemo, flat_ucb: showUcbDemo, uct_naive: showTreeDemo, uct_chance: showTileDemo };
const MAX_SCORE = 42000; // bout des barres : la même échelle dans tous les cours

/** Des barres de score de E1 : `rows` est une liste de [méthode, N]. */
function drawBars(rows, { e1 }) {
  const sameMethod = rows.every(([method]) => method === rows[0][0]);
  const lines = rows.map(([method, budget]) => {
    const { mean } = e1.scores[method].find((row) => row.n_simulations === budget);
    const label = sameMethod ? `N = ${budget}` : COURSES.find(({ key }) => key === method).name;
    return `<div><span>${label}</span><i style="width: ${(100 * mean) / MAX_SCORE}%"></i><strong>${formatNumber(mean)}</strong></div>`;
  });
  const caption = sameMethod ? "" : "<p>Score moyen dans notre expérience E1, avec 400 simulations par coup :</p>";
  return `${caption}<div class="course-scores${sameMethod ? "" : " named"}">${lines.join("")}</div>`;
}

/** `back` : l'adresse de l'analyse que le visiteur regardait. */
export async function showCourse(container, key, back) {
  const [game, results] = await Promise.all([loadGame(EXAMPLE.agent, EXAMPLE.seed), loadResults()]);
  const { cells } = replay(game)[EXAMPLE.position];
  const points = game.points.slice(4 * EXAMPLE.position, 4 * EXAMPLE.position + 4);
  const action = parseInt(game.moves.slice(2 * EXAMPLE.position, 2 * EXAMPLE.position + 2), 16) >> 5;
  const means = BRANCHES.map((branch) => `${formatNumber(points[branch.action])} points pour ${branch.name.toLowerCase()}`);
  const corner = results.e3.scores.uct_chance.find(({ rollout }) => rollout === "corner").mean;

  const rank = COURSES.findIndex((course) => course.key === key);
  const course = COURSES[rank];
  const link = (other, label) => (other ? `<a href="#comprendre/cours/${other.key}">${label} : ${other.name}</a>` : "<span></span>");
  const text = course.text({
    means: `${means.slice(0, -1).join(", ")} et ${means.at(-1)}`,
    played: BRANCHES.find((branch) => branch.action === action).name.toLowerCase(),
    corner: formatNumber(corner),
    bars: (rows) => drawBars(rows, results),
  });

  container.innerHTML = `
    <div class="course">
      <a class="course-back" href="${back}">Retour à Comprendre</a>
      <article class="leaf-panel">
        <header>${methodIcon(key)}<div><h1>${course.name}</h1><p class="lead">${course.lead}</p></div></header>
        ${text}
        <nav class="course-links" aria-label="Autres cours">
          ${link(COURSES[rank - 1], "Cours précédent")}${link(COURSES[rank + 1], "Cours suivant")}
        </nav>
      </article>
    </div>`;
  scrollTo(0, 0);
  const canvas = container.querySelector(".board");
  const board = canvas && new Board(canvas, wood);
  board?.show({ cells });
  const stopDemo = DEMOS[key](container.querySelector('[data-id="demo"]'), cells, action);
  return () => {
    stopDemo();
    board?.destroy();
  };
}
