/** Les cours de l'onglet Comprendre : une page courte par algorithme. */

import { Board } from "./board.js";
import { formatNumber, loadGame, loadResults } from "./data.js";
import { showFlatDemo } from "./flat-demo.js";
import { replay } from "./game.js";
import { BRANCHES, methodIcon } from "./tree.js";
import { wood } from "./wood.js";

/** Les méthodes qui ont déjà leur cours. */
export const COURSES = ["flat"];

/** La grille d'exemple : une vraie décision de Flat MC, choisie parce que l'écart y est net. */
const EXAMPLE = { agent: "flat", seed: 100010, position: 114 };

const flatCourse = ({ means, played, scores }) => `
  <header>
    ${methodIcon("flat")}
    <div>
      <h1>Flat MC</h1>
      <p class="lead">Pour choisir un coup, Flat MC essaie chaque direction un grand nombre de fois, puis garde celle qui rapporte le plus en moyenne.</p>
    </div>
  </header>

  <h2>L'idée</h2>
  <p>Comment savoir si « gauche » est un bon coup ? L'agent n'a ni stratégie ni expérience. Il le teste : il joue gauche, puis il termine la partie <strong>au hasard</strong>, et il note les points gagnés. C'est une <strong>simulation</strong>.</p>
  <p>Une seule simulation ne veut rien dire, car tout dépend de la chance. Mais la moyenne d'une centaine de simulations donne une bonne idée de la valeur du coup.</p>

  <h2>Essaie sur une vraie grille</h2>
  <div class="course-example">
    <div class="board-frame"><canvas class="board"></canvas></div>
    <div data-id="demo"></div>
  </div>
  <p>Pendant la vraie partie, l'agent a trouvé ${means}. Il a donc joué <strong>${played}</strong>. Tes moyennes sont un peu différentes, car tes simulations ne sont pas les mêmes, mais à 100 parties, tu devrais presque toujours trouver le même coup.</p>

  <h2>L'algorithme</h2>
  <div class="course-columns">
    <ol>
      <li>Lister les directions possibles.</li>
      <li>Partager les N simulations également : avec N = 400 et quatre directions, 100 chacune.</li>
      <li>Pour chaque simulation, jouer la direction, puis finir la partie au hasard et noter les points.</li>
      <li>Jouer la direction qui a la meilleure moyenne.</li>
    </ol>
    <pre><code>pour chaque direction possible a :
    total = 0
    répéter n fois :
        total += simulation(grille, a)
    moyenne[a] = total / n
jouer la direction de meilleure moyenne</code></pre>
  </div>
  <p>En formule, la valeur estimée d'une direction <var>a</var> est la moyenne des points <var>G</var> de ses <var>n</var> simulations :</p>
  <p class="formula"><var>Q</var>(<var>a</var>) = (<var>G</var><sub>1</sub> + <var>G</var><sub>2</sub> + … + <var>G</var><sub><var>n</var></sub>) / <var>n</var></p>

  <h2>Ce qui marche, ce qui manque</h2>
  <p>Plus il y a de simulations, plus la moyenne est précise, mais le progrès ralentit : pour diviser l'erreur par deux, il faut quatre fois plus de simulations. Voici le score moyen de Flat MC dans notre expérience E1 :</p>
  <div class="course-scores">${scores}</div>
  <ul>
    <li><strong>Il gaspille des simulations.</strong> Une direction clairement mauvaise en reçoit autant que les autres. Flat UCB corrige ce défaut.</li>
    <li><strong>Il ne regarde qu'un coup en avance.</strong> Tout ce qui suit est joué au hasard, alors qu'un bon joueur continuerait bien. Les agents UCT corrigent ce défaut avec un arbre.</li>
  </ul>`;

/** `back` : l'adresse de l'analyse que le visiteur regardait. */
export async function showCourse(container, key, back) {
  const [game, results] = await Promise.all([loadGame(EXAMPLE.agent, EXAMPLE.seed), loadResults()]);
  const { cells } = replay(game)[EXAMPLE.position];
  const points = game.points.slice(4 * EXAMPLE.position, 4 * EXAMPLE.position + 4);
  const action = parseInt(game.moves.slice(2 * EXAMPLE.position, 2 * EXAMPLE.position + 2), 16) >> 5;
  const list = BRANCHES.map((branch) => `${formatNumber(points[branch.action])} points pour ${branch.name.toLowerCase()}`);
  const budgets = results.e1.scores.flat;
  const best = Math.max(...budgets.map(({ mean }) => mean));

  container.innerHTML = `
    <div class="course">
      <a class="course-back" href="${back}">Retour à Comprendre</a>
      <article class="leaf-panel">${flatCourse({
        means: `${list.slice(0, -1).join(", ")} et ${list.at(-1)}`,
        played: BRANCHES.find((branch) => branch.action === action).name.toLowerCase(),
        scores: budgets.map(({ n_simulations: n, mean }) => `
          <div><span>N = ${n}</span><i style="width: ${(100 * mean) / best}%"></i><strong>${formatNumber(mean)}</strong></div>`).join(""),
      })}
        <p class="course-next"><a href="#comprendre/${EXAMPLE.agent}/${EXAMPLE.seed}/${EXAMPLE.position}">Voir cette grille dans Comprendre</a></p>
      </article>
    </div>`;
  scrollTo(0, 0);
  const board = new Board(container.querySelector(".board"), wood);
  board.show({ cells });
  const stopDemo = showFlatDemo(container.querySelector('[data-id="demo"]'), cells);
  return () => {
    stopDemo();
    board.destroy();
  };
}
