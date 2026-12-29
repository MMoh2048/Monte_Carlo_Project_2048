/**
 * Herbe vue de dessus, qui bouge avec le vent. Trois couches :
 * un fond dessiné une fois, des brins animés, et l'ombre d'un arbre.
 */

import { reducedMotion } from "./board.js";

const FRAME_TIME = 30; // une image toutes les 30 ms suffit
const BLADE_COLORS = ["#3f8331", "#56983a", "#6fac44", "#8cc053", "#a9d267"];

export class Grass {
  constructor(canvas) {
    this.canvas = canvas;
    this.wind = 1;
    this.active = false;
    new ResizeObserver(() => {
      this.build();
      this.restart();
    }).observe(canvas);
    reducedMotion.addEventListener("change", () => this.restart());
  }

  /** `wind` à 0 pour une herbe immobile. */
  start(wind = 1) {
    this.wind = wind;
    this.active = true;
    this.restart();
  }

  stop() {
    this.active = false;
    cancelAnimationFrame(this.request);
  }

  restart() {
    cancelAnimationFrame(this.request);
    if (this.active && this.blades) this.loop(performance.now());
  }

  loop(now) {
    const still = reducedMotion.matches || this.wind === 0;
    if (!still) this.request = requestAnimationFrame((next) => this.loop(next));
    if (!still && now - (this.drawnAt ?? 0) < FRAME_TIME) return;
    this.drawnAt = now;
    this.draw(now / 1000, still ? 0 : this.wind);
  }

  build() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!width || !height) return;
    this.width = this.canvas.width = width;
    this.height = this.canvas.height = height;

    let state = 77; // toujours la même herbe
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    this.background = drawBackground(width, height, random);
    // Un brin : [x, y, inclinaison, longueur], du fond vers l'avant
    const count = Math.floor(Math.min(6500, (width * height) / 210));
    this.blades = Array.from({ length: count }, () => [
      random() * width,
      random() * (height + 14),
      (random() - 0.5) * 8,
      11 + random() * 11,
    ]).sort((a, b) => a[1] - b[1]);
    this.shadow = drawTreeShadow(width, height, random);
  }

  draw(time, wind) {
    const context = this.canvas.getContext("2d");
    context.drawImage(this.background, 0, 0);

    // Un seul tracé par couleur : bien plus rapide qu'un tracé par brin.
    const paths = BLADE_COLORS.map(() => new Path2D());
    for (const [x, y, lean, length] of this.blades) {
      const gust =
        Math.sin(x * 0.006 + y * 0.0035 - time * 1.1) +
        0.6 * Math.sin(x * 0.013 - y * 0.009 - time * 1.7);
      const sway = (gust * 6 + Math.sin(time * 3 + x) * 1.2) * wind + lean;
      const shade = Math.round(1.7 + gust * 1.25 * Math.min(1, wind + 0.3));
      const path = paths[Math.max(0, Math.min(4, shade))];
      path.moveTo(x, y);
      path.quadraticCurveTo(x + sway * 0.25, y - length * 0.65, x + sway, y - length + Math.abs(sway) * 0.25);
    }
    context.lineWidth = 1.7;
    context.lineCap = "round";
    paths.forEach((path, i) => {
      context.strokeStyle = BLADE_COLORS[i];
      context.stroke(path);
    });

    context.globalAlpha = 0.34;
    const x = Math.sin(time * 0.5) * 7 * wind;
    const y = Math.cos(time * 0.37) * 5 * wind;
    context.drawImage(this.shadow, x, y, this.width, this.height);
    context.globalAlpha = 1;
  }
}

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

/** Sol, taches de couleur, brins immobiles et pâquerettes. */
function drawBackground(width, height, random) {
  const canvas = newCanvas(width, height);
  const context = canvas.getContext("2d");
  const area = width * height;
  context.fillStyle = "#437c30";
  context.fillRect(0, 0, width, height);

  for (let i = 0; i < area / 9000; i++) {
    const x = random() * width;
    const y = random() * height;
    const radius = 60 + random() * 150;
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, random() < 0.5 ? "rgba(122,170,62,.28)" : "rgba(28,84,40,.26)");
    gradient.addColorStop(1, "rgba(60,120,40,0)");
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  context.lineCap = "round";
  context.lineWidth = 1.5;
  for (const color of ["#2f6a2a", "#3b7a2e", "#4f8f36", "#62a03d", "#77b048"]) {
    context.strokeStyle = color;
    context.beginPath();
    for (let i = 0; i < area / 260; i++) {
      const x = random() * width;
      const y = random() * height;
      const lean = (random() - 0.5) * 1.8;
      const length = 7 + random() * 9;
      context.moveTo(x, y);
      context.quadraticCurveTo(x + lean * 2, y - length * 0.6, x + lean * length * 0.7, y - length);
    }
    context.stroke();
  }

  for (let i = 0; i < area / 26000; i++) {
    const x = random() * width;
    const y = random() * height;
    const petal = 2.2 + random() * 1.2;
    context.fillStyle = "#fffdf2";
    for (let k = 0; k < 7; k++) {
      const angle = k * 0.9;
      context.beginPath();
      context.ellipse(
        x + Math.cos(angle) * petal * 1.3,
        y + Math.sin(angle) * petal * 1.3,
        petal, petal * 0.55, angle, 0, 7,
      );
      context.fill();
    }
    context.fillStyle = "#f2b821";
    context.beginPath();
    context.arc(x, y, petal * 0.75, 0, 7);
    context.fill();
  }
  return canvas;
}

/** Ombre de deux branches feuillues, dessinée à moitié taille : elle est floue de toute façon. */
function drawTreeShadow(width, height, random) {
  const scale = 0.5;
  const canvas = newCanvas(width * scale, height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = context.strokeStyle = "#0d3a22";
  context.lineCap = "round";

  const drawLeaves = (x, y, radius) => {
    for (let i = 0; i < radius * 2.2; i++) {
      const angle = random() * 6.3;
      const distance = Math.sqrt(random()) * radius;
      context.beginPath();
      context.ellipse(
        x + Math.cos(angle) * distance,
        y + Math.sin(angle) * distance,
        7 + random() * 5, 3.5 + random() * 2, random() * 3, 0, 7,
      );
      context.fill();
    }
  };
  const drawBranch = (x, y, angle, length, thickness) => {
    const endX = x + Math.cos(angle) * length;
    const endY = y + Math.sin(angle) * length;
    context.lineWidth = thickness;
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(endX, endY);
    context.stroke();
    if (thickness < 3) {
      drawLeaves(endX, endY, 30);
      return;
    }
    drawBranch(endX, endY, angle - 0.35 - random() * 0.25, length * 0.78, thickness * 0.62);
    drawBranch(endX, endY, angle + 0.3 + random() * 0.3, length * 0.74, thickness * 0.6);
  };
  const reach = Math.min(width, 1200) * scale;
  drawBranch(-20, height * scale * 0.05, 0.55, reach * 0.13, 16);
  drawBranch(width * scale + 20, height * scale * 1.02, 3.75, reach * 0.11, 13);
  return canvas;
}
