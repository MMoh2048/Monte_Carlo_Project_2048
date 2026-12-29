/**
 * Dessin d'un plateau sur un canvas, avec l'animation des tuiles.
 * L'apparence vient d'un « habillage » : wood.js pour le parc.
 */

const SLIDE_PART = 0.7; // part de l'animation consacrée au glissement

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const boards = new Set(); // plateaux présents sur la page

export class Board {
  constructor(canvas, skin) {
    this.canvas = canvas;
    this.skin = skin;
    this.frame = null;
    this.sprites = new Map();
    canvas.setAttribute("role", "img");
    boards.add(this);

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas);
    // Les nombres sont dessinés dans le canvas : il faut les refaire quand la police arrive.
    document.fonts.load('800 40px "National Park"', "2048").then(() => {
      this.sprites.clear();
      this.draw(1);
    });
  }

  resize() {
    const width = this.canvas.clientWidth;
    if (width === 0) return;
    const ratio = Math.min(2, devicePixelRatio || 1) * (width < 200 ? 1.5 : 1);
    this.size = this.canvas.width = this.canvas.height = Math.round(width * ratio);
    this.sprites.clear();
    this.background = null;
    this.draw(1);
  }

  /** Affiche une image de la partie. `duration` en millisecondes, 0 pour ne pas animer. */
  show(frame, duration = 0) {
    this.frame = frame;
    this.canvas.setAttribute("aria-label", describe(frame.cells));
    cancelAnimationFrame(this.request);
    if (!duration || !frame.slides || reducedMotion.matches) {
      this.draw(1);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const progress = Math.max(0, Math.min(1, (now - start) / duration));
      this.draw(progress);
      if (progress < 1) this.request = requestAnimationFrame(step);
    };
    this.request = requestAnimationFrame(step);
  }

  draw(progress) {
    if (!this.size || !this.frame || this.emptied) return;
    const { size, skin, frame } = this;
    const gap = size * 0.026;
    const border = size * 0.038;
    const side = (size - 2 * border - 3 * gap) / 4; // côté d'une tuile
    const margin = side * skin.margin; // place pour l'ombre autour de la tuile

    if (!this.background) {
      this.background = newCanvas(size);
      const cells = Array.from({ length: 16 }, (_, i) => [
        border + (i % 4) * (side + gap),
        border + (i >> 2) * (side + gap),
      ]);
      skin.drawBackground(this.background.getContext("2d"), size, cells, side);
    }

    const context = this.canvas.getContext("2d");
    context.clearRect(0, 0, size, size);
    context.drawImage(this.background, 0, 0);

    const put = (column, row, tile, scale = 1) => {
      if (!this.sprites.has(tile)) {
        const sprite = newCanvas(Math.ceil(side + 2 * margin));
        skin.drawTile(sprite.getContext("2d"), tile, side, margin);
        this.sprites.set(tile, sprite);
      }
      const sprite = this.sprites.get(tile);
      const width = sprite.width * scale;
      const shift = (sprite.width - width) / 2 - margin;
      const x = border + column * (side + gap) + shift;
      const y = border + row * (side + gap) + shift;
      context.drawImage(sprite, x, y, width, width);
    };

    if (progress >= 1) {
      frame.cells.forEach((tile, i) => tile && put(i % 4, i >> 2, tile));
      return;
    }

    // 1. Les tuiles glissent.
    if (progress < SLIDE_PART) {
      const t = progress / SLIDE_PART;
      const eased = 1 - (1 - t) ** 2;
      for (const [from, to, tile] of frame.slides) {
        const column = (from % 4) + ((to % 4) - (from % 4)) * eased;
        const row = (from >> 2) + ((to >> 2) - (from >> 2)) * eased;
        put(column, row, tile);
      }
      return;
    }

    // 2. La nouvelle tuile grandit, les tuiles fusionnées gonflent un peu.
    const t = (progress - SLIDE_PART) / (1 - SLIDE_PART);
    const arrivals = Array(16).fill(0);
    for (const [, to] of frame.slides) arrivals[to] += 1;
    frame.cells.forEach((tile, i) => {
      if (!tile) return;
      let scale = 1;
      if (i === frame.spawned) scale = 0.3 + 0.7 * t;
      else if (arrivals[i] > 1) scale = 1 + 0.09 * Math.sin(Math.PI * t);
      put(i % 4, i >> 2, tile, scale);
    });
  }

  /** Vide le plateau pour de bon et renvoie ses tuiles, avec leur place dans la fenêtre. */
  takeTiles() {
    if (!this.size || !this.frame) return [];
    const { left, top, width } = this.canvas.getBoundingClientRect();
    if (width === 0) return [];
    this.draw(1);
    const { size, sprites, background, frame } = this;
    const scale = width / size;
    const gap = size * 0.026;
    const border = size * 0.038;
    const side = (size - 2 * border - 3 * gap) / 4;
    this.emptied = true;
    cancelAnimationFrame(this.request);
    const context = this.canvas.getContext("2d");
    context.clearRect(0, 0, size, size);
    context.drawImage(background, 0, 0);
    return frame.cells.flatMap((tile, i) => {
      if (!tile) return [];
      const sprite = sprites.get(tile);
      const x = left + (border + (i % 4) * (side + gap) + side / 2) * scale;
      const y = top + (border + (i >> 2) * (side + gap) + side / 2) * scale;
      return [{ sprite, x, y, width: sprite.width * scale, row: i >> 2 }];
    });
  }

  destroy() {
    boards.delete(this);
    this.observer.disconnect();
    cancelAnimationFrame(this.request);
  }
}

/** Les tuiles de tous les plateaux de la page, qui restent vides ensuite. */
export function takeAllTiles() {
  return [...boards].flatMap((board) => board.takeTiles());
}

function newCanvas(size) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}

/** Description de la grille pour les lecteurs d'écran. */
function describe(cells) {
  const rows = [0, 1, 2, 3].map((row) => {
    const tiles = cells.slice(4 * row, 4 * row + 4).map((tile) => (tile ? 2 ** tile : "vide"));
    return `Ligne ${row + 1} : ${tiles.join(", ")}`;
  });
  return `Plateau de 2048. ${rows.join(". ")}`;
}
