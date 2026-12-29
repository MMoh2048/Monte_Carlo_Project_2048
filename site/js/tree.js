/**
 * L'arbre de l'onglet Comprendre : une branche par direction, une feuille par simulation.
 * Les petits arbres des cartes représentent les méthodes.
 */

import { DOWN, LEFT, RIGHT, UP } from "./game.js";

/** Les branches de gauche à droite, avec le centre de leur feuillage. */
export const BRANCHES = [
  { action: LEFT, name: "Gauche", x: 90, y: 180 },
  { action: UP, name: "Haut", x: 270, y: 92 },
  { action: DOWN, name: "Bas", x: 450, y: 92 },
  { action: RIGHT, name: "Droite", x: 630, y: 180 },
];

const GOLDEN_ANGLE = 2.39996; // répartit les feuilles comme les graines d'un tournesol
const CROWN_RADIUS = 84; // au-delà, deux feuillages se toucheraient

/** Tracé de `count` feuilles autour d'un point, en deux tons : [foncé, clair]. */
function leaves(centerX, centerY, count) {
  const spacing = Math.min(5.8, CROWN_RADIUS / Math.sqrt(Math.max(1, count)));
  const tones = ["", ""];
  for (let i = 0; i < count; i++) {
    const distance = spacing * Math.sqrt(i + 0.5);
    const angle = i * GOLDEN_ANGLE;
    const x = centerX + distance * Math.cos(angle);
    const y = centerY + 0.92 * distance * Math.sin(angle);
    const tilt = angle * 1.7 + 1;
    const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
    const point = (along, across) =>
      `${(x + along * cos - across * sin).toFixed(1)} ${(y + along * sin + across * cos).toFixed(1)}`;
    // Une feuille : deux courbes qui se rejoignent aux pointes
    tones[i % 5 < 2 ? 0 : 1] +=
      `M${point(-8, 0)}Q${point(0, 6.5)} ${point(8, 0)}Q${point(0, -6.5)} ${point(-8, 0)}Z`;
  }
  return tones;
}

/** `counts` : nombre de feuilles par action. `chosen` : l'action dessinée en doré. */
export function drawTree(counts, chosen) {
  let twigs = "";
  let green = ["", ""];
  let gold = ["", ""];
  for (const { action, x, y } of BRANCHES) {
    for (const angle of [-2.6, -1.9, -1.2, -0.5]) {
      twigs += `M${x} ${y + 18}l${(34 * Math.cos(angle)).toFixed(1)} ${(34 * Math.sin(angle)).toFixed(1)}`;
    }
    const tones = leaves(x, y, counts[action]);
    if (action === chosen) gold = tones;
    else green = green.map((path, i) => path + tones[i]);
  }
  const name = BRANCHES.find(({ action }) => action === chosen).name.toLowerCase();
  return `
    <svg class="tree" viewBox="0 0 720 384" role="img"
      aria-label="Arbre à quatre branches, une par direction. La branche ${name} est choisie.">
      <path d="M150 378Q360 352 570 378Z" fill="#a9cf78"/>
      <g fill="none" stroke="#6a4324" stroke-linecap="round">
        <path d="M360 372C352 330 362 300 358 262" stroke-width="30"/>
        <path d="M340 374Q322 372 310 379M380 374Q398 372 412 379" stroke-width="12"/>
        <path d="M358 300C330 262 190 270 90 200" stroke-width="15"/>
        <path d="M359 275C352 210 300 180 270 105" stroke-width="15"/>
        <path d="M359 275C366 210 420 180 450 105" stroke-width="15"/>
        <path d="M360 300C390 262 530 270 630 200" stroke-width="15"/>
        <path d="${twigs}" stroke-width="5"/>
      </g>
      <path d="M352 366C346 330 354 300 351 270" stroke="#8f6238" stroke-width="6" fill="none" stroke-linecap="round"/>
      <path d="${green[0]}" fill="#3c7a34"/><path d="${green[1]}" fill="#6aa544"/>
      <path d="${gold[0]}" fill="#c9660f"/><path d="${gold[1]}" fill="#f0a02a"/>
    </svg>`;
}

/* ---------- Un petit arbre par méthode ---------- */

const LIMBS = "M24 45V31M24 33L9 22M24 31L18 13M24 31L30 13M24 33L39 22";
const DEEP_LIMBS =
  `${LIMBS}M9 22L4 14M9 22L13 13M18 13L14 5M18 13L22 6M30 13L26 6M30 13L34 5M39 22L35 13M39 22L44 14`;
const TIPS = [[4, 13], [13, 12], [14, 5], [22, 6], [26, 6], [34, 5], [35, 12], [44, 13]];
const FORKS = [[9, 22, 3], [18, 13, 3], [30, 13, 3], [39, 22, 3]];

const ICONS = {
  random: { limbs: "M24 45V22M24 32L34 20", leaves: [[34, 19, 4]], buds: [] },
  flat: { limbs: LIMBS, leaves: [[9, 21, 6], [18, 12, 6], [30, 12, 6], [39, 21, 6]], buds: [] },
  flat_ucb: { limbs: LIMBS, leaves: [[9, 21, 3.5], [18, 12, 8.5], [30, 12, 5], [39, 21, 3.5]], buds: [] },
  uct_naive: { limbs: DEEP_LIMBS, leaves: TIPS.map(([x, y]) => [x, y, 4]), buds: [] },
  uct_chance: { limbs: DEEP_LIMBS, leaves: TIPS.map(([x, y]) => [x, y, 4]), buds: FORKS },
};

const circles = (list) =>
  list.map(([x, y, r]) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join("");

/** Les couleurs viennent de la carte (style.css), qui change quand elle est choisie. */
export function methodIcon(method) {
  const icon = ICONS[method];
  return `
    <svg class="method-icon" aria-hidden="true" width="64" height="64" viewBox="0 0 48 48">
      <path class="limbs" d="${icon.limbs}"/>
      <path class="leaves" d="${circles(icon.leaves)}"/>
      <path class="buds" d="${circles(icon.buds)}"/>
    </svg>`;
}
