/** Toutes les tuiles de la page se décrochent et tombent : l'entrée dans la salle du champion. */

import { takeAllTiles } from "./board.js";

const GRAVITY = 2600; // pixels par seconde, à chaque seconde
const DOORS_AFTER = 750; // les portes se ferment pendant que les dernières tuiles tombent

/** La promesse se termine quand les portes peuvent se fermer. */
export async function dropTiles() {
  const tiles = takeAllTiles().map((tile) => ({
    ...tile,
    delay: (3 - tile.row) * 0.07 + Math.random() * 0.12, // la rangée du bas part la première
    push: (Math.random() - 0.5) * 260,
    jump: 120 + Math.random() * 160,
    spin: (Math.random() - 0.5) * 7,
  }));
  if (tiles.length === 0) return;

  const canvas = document.createElement("canvas");
  canvas.className = "falling";
  canvas.setAttribute("aria-hidden", "true");
  const ratio = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * ratio;
  canvas.height = innerHeight * ratio;
  document.body.append(canvas);
  const context = canvas.getContext("2d");

  const begin = performance.now();
  const step = (now) => {
    const time = Math.max(0, now - begin) / 1000;
    let left = 0; // tuiles encore visibles
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, innerWidth, innerHeight);
    for (const { sprite, x, y, width, delay, push, jump, spin } of tiles) {
      const t = Math.max(0, time - delay);
      const top = y - jump * t + (GRAVITY * t * t) / 2;
      if (top > innerHeight + width) continue;
      left += 1;
      context.save();
      context.translate(x + push * t, top);
      context.rotate(spin * t);
      context.drawImage(sprite, -width / 2, -width / 2, width, width);
      context.restore();
    }
    if (left) requestAnimationFrame(step);
    else canvas.remove();
  };
  requestAnimationFrame(step);
  await new Promise((resolve) => setTimeout(resolve, DOORS_AFTER));
}
