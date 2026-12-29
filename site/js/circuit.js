/**
 * L'arbre électronique du tournoi : des pistes de circuit imprimé, coudées à 45 degrés.
 * Le dessin occupe un cadre de 1360 sur 860 : les tours avancent des bords vers le centre.
 */

const WIDTH = 1360;
const HEIGHT = 848; // hauteur des quatre huitièmes empilés
const CENTER = WIDTH / 2;
const OFFSETS = [-16, -8, 0, 8, 16]; // cinq pistes parallèles par faisceau
const BEND = 0.414; // décalage au coude, pour garder les pistes à égale distance

const round = (number) => Number(number.toFixed(1));

/** Faisceau d'un huitième vers son quart : il part à la hauteur y0 et arrive à y1. */
function sideways(x0, y0, x1, y1) {
  const forward = Math.sign(x1 - x0);
  const down = Math.sign(y1 - y0);
  const drop = Math.abs(y1 - y0);
  const start = (Math.abs(x1 - x0) - drop) / 2;
  return OFFSETS.map((d) => {
    const x = x0 + forward * (start - down * BEND * d);
    return `M${x0 - forward * 8} ${y0 + d}H${round(x)}L${round(x + forward * drop)} ${y1 + d}H${x1 + forward * 8}`;
  }).join("");
}

const vertical = (x, y0, y1) => OFFSETS.map((d) => `M${x + d} ${y0}V${y1}`).join("");
const horizontal = (x0, x1, y) => OFFSETS.map((d) => `M${x0} ${y + d}H${x1}`).join("");

/** Le tronc, sous la finale, et ses racines. */
function trunk() {
  let path = "";
  for (let k = -5; k <= 5; k++) {
    const x = CENTER + 9 * k;
    const rank = Math.abs(k);
    const side = Math.sign(k);
    if (rank < 2) {
      path += `M${x} 540V846`;
    } else {
      const bend = 18 + 5 * rank;
      path += `M${x} 540V${832 - 14 * rank}l${side * bend} ${bend}H${x + side * (34 + 24 * rank)}`;
    }
  }
  return path;
}

/** Le feuillage au-dessus de la finale : des rameaux terminés par des pastilles de trois couleurs. */
function crown() {
  let lines = "";
  const pads = ["", "", ""];
  let count = 0;
  for (const side of [-1, 1]) {
    for (let rank = 0; rank < 8; rank++) {
      const spread = 4 + 9 * rank;
      const x0 = CENTER + side * (6 + 13 * rank);
      const x1 = x0 + side * spread;
      const bend = 128 + 20 * rank; // plus bas vers l'extérieur : les pistes ne se croisent pas
      const tip = bend - spread - (rank % 2 ? 34 : 88);
      lines += `M${x0} 300V${bend}L${x1} ${bend - spread}V${tip + 6}`;
      pads[count++ % 3] += `M${x1 - 6} ${tip}a6 6 0 1 0 12 0a6 6 0 1 0 -12 0`;
    }
  }
  return { lines, pads };
}

/** Le SVG complet. Chaque faisceau porte `data-trace="tour-match"` : la page change sa classe. */
export function drawCircuit() {
  const traces = {};
  for (const [side, first] of [[-1, 0], [1, 1]]) {
    const x = (fromCenter) => CENTER + side * fromCenter;
    const eighth = 4 * first;
    traces[`0-${eighth}`] = sideways(x(480), 41, x(436), 76);
    traces[`0-${eighth + 1}`] = sideways(x(480), 245, x(436), 210);
    traces[`0-${eighth + 2}`] = sideways(x(480), HEIGHT - 245, x(436), HEIGHT - 210);
    traces[`0-${eighth + 3}`] = sideways(x(480), HEIGHT - 41, x(436), HEIGHT - 76);
    traces[`1-${2 * first}`] = vertical(x(326), 230, 330);
    traces[`1-${2 * first + 1}`] = vertical(x(326), HEIGHT - 230, HEIGHT - 330);
    traces[`2-${first}`] = horizontal(x(230), x(140), HEIGHT / 2);
  }
  traces["3-0"] = trunk();
  const { lines, pads } = crown();
  return `
    <svg class="circuit" aria-hidden="true" width="${WIDTH}" height="860" viewBox="0 0 ${WIDTH} 860">
      <path class="twigs" d="${lines}"/>
      ${Object.entries(traces)
        .map(([key, d]) => `<g class="trace" data-trace="${key}"><path d="${d}"/><path class="current" d="${d}"/></g>`)
        .join("")}
      ${pads.map((d, i) => `<path class="pads pads-${i}" d="${d}"/>`).join("")}
    </svg>`;
}
