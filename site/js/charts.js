/**
 * Les graphiques de l'onglet Résultats, en SVG. Chaque fonction reçoit des chiffres et renvoie
 * du texte SVG : rien n'est écrit en dur ici.
 */

import { formatNumber } from "./data.js";

const PANEL = "#0b1f25";
const point = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
const line = (points) => `M${points.map(([x, y]) => point(x, y)).join("L")}`;

/** Écarte des étiquettes trop proches, sans changer leur ordre. */
function spread(positions, gap) {
  const order = positions.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0]);
  for (let k = 1; k < order.length; k++) {
    order[k][0] = Math.max(order[k][0], order[k - 1][0] + gap);
  }
  const result = [];
  for (const [y, i] of order) result[i] = y;
  return result;
}

/** E1 : une courbe par agent. `series` : [{ name, color, values }], `selected` : colonne lue. */
export function lineChart(series, columns, selected) {
  const X = [110, 260, 470];
  const y = (value) => 262 - value * 0.0056;
  const labels = spread(series.map(({ values }) => y(values.at(-1)) + 5), 17);
  return `
    <svg role="img" aria-label="Score moyen selon le nombre de simulations, pour ${series.length} agents" viewBox="0 0 640 300">
      ${[0, 1, 2, 3, 4].map((k) => `
        <path class="grid" d="M52 ${y(k * 10000)}H500"/>
        <text class="soft" x="44" y="${y(k * 10000) + 5}" text-anchor="end">${k ? `${k}0 k` : 0}</text>`).join("")}
      <rect x="${X[selected] - 22}" y="20" width="44" height="242" rx="6" fill="#163b46"/>
      ${series.map(({ color, values }) => `
        <path d="${line(values.map((value, i) => [X[i], y(value)]))}" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>
        ${values.map((value, i) => `<circle cx="${X[i]}" cy="${y(value)}" r="5.5" fill="${color}" stroke="${PANEL}" stroke-width="2"/>`).join("")}`).join("")}
      ${series.map(({ name }, i) => `<text x="506" y="${labels[i]}" font-weight="600">${name}</text>`).join("")}
      ${columns.map((column, i) => `
        <g data-column="${i}">
          <rect x="${X[i] - 65}" y="20" width="130" height="272" fill="transparent"/>
          <text x="${X[i]}" y="284" text-anchor="middle">${column}</text>
        </g>`).join("")}
    </svg>`;
}

/** Cent touches : les premières ont atteint 4096, les suivantes 2048. Les taux vont de 0 à 1. */
export function hundredKeys(name, rate2048, rate4096) {
  const [some, most] = [Math.round(100 * rate4096), Math.round(100 * rate2048)];
  const keys = (from, to) =>
    Array.from({ length: to - from }, (_, k) => {
      const i = from + k;
      return `M${1 + (i % 20) * 10} ${(2 + Math.floor(i / 20) * 20.4).toFixed(1)}h8v17h-8z`;
    }).join("");
  return `
    <svg role="img" aria-label="${name} : 2048 atteint dans ${most} % des parties, 4096 dans ${some} %" viewBox="0 0 200 104">
      <path d="${keys(most, 100)}" fill="#0b262e"/>
      <path d="${keys(some, most)}" fill="#ff4fa8"/>
      <path d="${keys(0, some)}" fill="#ffffff"/>
    </svg>`;
}

/** E2 : score selon c, avec la bande à 95 %. `chosen` : la valeur retenue. */
export function scopeChart(rows, chosen) {
  const x = (c) => 60 + c * 350;
  const y = (value) => 280 - value * 0.0055;
  const band = [...rows.map(({ c, high }) => [x(c), y(high)]), ...[...rows].reverse().map(({ c, low }) => [x(c), y(low)])];
  const label = ({ c, mean, high }, i) => {
    if (i < 2) return `x="${x(c) + 14}" y="${y(mean) + 6}"`; // courbe très raide : à droite du point
    const isLast = i === rows.length - 1;
    return `x="${x(c) + (isLast ? 6 : 0)}" y="${y(high) - 9}" text-anchor="${isLast ? "end" : "middle"}"`;
  };
  return `
    <svg role="img" aria-label="Score moyen selon la constante d'exploration c" viewBox="0 0 580 330">
      <path d="M60 40V280M60 40H550M60 100H550M60 160H550M60 220H550M157 40V280M255 40V280M353 40V280M451 40V280M549 40V280" stroke="#12505c"/>
      <path d="M60 280H550" stroke="#4b8794" stroke-width="1.5"/>
      <path d="${line(band)}Z" fill="#7ce7a8" fill-opacity=".22"/>
      <path d="${line(rows.map(({ c, mean }) => [x(c), y(mean)]))}" fill="none" stroke="#7ce7a8" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      ${rows.map((row, i) => `
        <circle cx="${x(row.c)}" cy="${y(row.mean)}" r="${row.c === chosen ? 10 : 7}" fill="${row.c === chosen ? "#ffd24a" : "#7ce7a8"}" stroke="#06303a" stroke-width="3"/>
        <text ${label(row, i)} font-weight="700">${formatNumber(row.mean)}</text>
        <text x="${x(row.c)}" y="304" text-anchor="middle">${String(row.c).replace(".", ",")}</text>`).join("")}
    </svg>`;
}

/** E3 : un cadran, de 0 à `max` points. */
export function gauge(label, value, color, max) {
  const at = (radius, angle) => point(100 - radius * Math.cos(angle), 108 - radius * Math.sin(angle));
  const angle = (Math.PI * value) / max;
  const marks = [1, 2, 3, 4, 5].map((k) => `M${at(69, (k * Math.PI) / 6)}L${at(91, (k * Math.PI) / 6)}`).join("");
  return `
    <svg role="img" aria-label="${label} : ${formatNumber(value)}" viewBox="0 0 200 122">
      <path d="M20 108A80 80 0 0 1 180 108" fill="none" stroke="#1d4552" stroke-width="20"/>
      <path d="M20 108A80 80 0 0 1 ${at(80, angle)}" fill="none" stroke="${color}" stroke-width="20"/>
      <path d="${marks}" stroke="${PANEL}" stroke-width="3"/>
      <path d="M100 108L${at(62, angle)}" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
      <circle cx="100" cy="108" r="8" fill="#ffffff"/>
    </svg>`;
}

/** Part des duels gagnés, entre 0 et 1 : un anneau de cent traits. */
export function ring(label, share, color) {
  const percent = Math.round(100 * share);
  const ticks = (from, to) => {
    let path = "";
    for (let i = from; i < to; i++) {
      const angle = (i * Math.PI) / 50;
      const at = (radius) => point(90 + radius * Math.sin(angle), 90 - radius * Math.cos(angle));
      path += `M${at(58)}L${at(82)}`;
    }
    return path;
  };
  return `
    <svg role="img" aria-label="${label} : ${percent} % des duels gagnés" viewBox="0 0 180 180">
      <path d="${ticks(percent, 100)}" stroke="${color}" stroke-width="4.4"/>
      <path d="${ticks(0, percent)}" stroke="#3fd0c6" stroke-width="4.4"/>
      <text x="90" y="103" text-anchor="middle" font-size="40" font-weight="800">${percent} %</text>
    </svg>`;
}

const STACKS = 56; // colonnes de points du nuage
export const ZONES = 28; // zones que l'on peut lire, de deux colonnes chacune

/** Largeur d'une zone, en points : une valeur ronde qui fait tenir tous les scores. */
export function zoneWidth(scores) {
  const needed = (Math.max(...scores) + 1) / ZONES;
  const power = 10 ** Math.floor(Math.log10(needed));
  return [1, 1.5, 2, 3, 5, 10].map((k) => k * power).find((width) => width >= needed);
}

/** Un point par partie. `marked` : le score du point doré, `selected` : la zone lue. */
export function dotCloud(scores, marked, selected) {
  const width = zoneWidth(scores);
  const stackOf = (score) => Math.floor((score * STACKS) / (width * ZONES));
  const counts = Array(STACKS).fill(0);
  for (const score of scores) counts[stackOf(score)] += 1;

  // Les points les plus gros possibles, tant que la plus haute colonne tient dans 214.
  let step = 6.8;
  const perRow = () => Math.floor(20 / step);
  while (Math.ceil(Math.max(...counts) / perRow()) * step > 214) step -= 0.1;
  const radius = step * 0.43;

  const filled = Array(STACKS).fill(0);
  let dots = "";
  let gold = null;
  for (const score of [...scores].sort((a, b) => a - b)) {
    const stack = stackOf(score);
    const rank = filled[stack]++;
    const x = 10 + stack * 21 + step / 2 + (rank % perRow()) * step;
    const y = 223 - Math.floor(rank / perRow()) * step;
    if (score === marked && !gold) gold = [x, y];
    else dots += `M${point(x - radius, y)}a${radius} ${radius} 0 1 0 ${2 * radius} 0a${radius} ${radius} 0 1 0 ${-2 * radius} 0`;
  }
  const unit = (value) => (value >= 1000 ? `${formatNumber(value / 1000)} k` : value);
  return `
    <svg role="img" aria-label="Répartition des scores de ${scores.length} parties" viewBox="0 0 1200 270">
      <rect x="${10 + selected * 42}" y="0" width="42" height="226" rx="6" fill="#163b46"/>
      <path d="${dots}" fill="#5fb7c4"/>
      <path d="M10 228H1190" stroke="#4b8794" stroke-width="1.5"/>
      ${gold ? `<circle cx="${gold[0]}" cy="${gold[1]}" r="8" fill="#ffd24a" stroke="${PANEL}" stroke-width="2"/>` : ""}
      ${Array.from({ length: ZONES }, (_, i) => `<rect data-zone="${i}" x="${10 + i * 42}" y="0" width="42" height="228" fill="transparent"/>`).join("")}
      ${[0, 4, 8, 12, 16, 20, 24, 28].map((k) => `
        <text class="soft" x="${10 + k * 42}" y="254" text-anchor="${k === 0 ? "start" : k === ZONES ? "end" : "middle"}">${unit(k * width)}</text>`).join("")}
    </svg>`;
}
