/** Décor de la salle du champion : tuyaux de cuivre, vannes qui tournent et vapeur qui s'échappe. */

import { reducedMotion } from "./board.js";

const COPPER = [["#3d1a0f", 1], ["#8f4a28", 0.84], ["#bf7040", 0.56], ["#e9a877", 0.2]]; // [couleur, largeur]
const PUFF_LIFE = 2.2; // durée de vie d'une bouffée, en secondes
const TOP = 46; // hauteur du grand tuyau, sous la barre des onglets

export class Steam {
  constructor(canvas) {
    this.canvas = canvas;
    this.puff = makePuff();
    this.observer = new ResizeObserver(() => this.resize());
    addEventListener("big-merge", () => this.release()); // une grosse fusion ouvre toutes les vannes
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.puffs = [];
    this.observer.observe(this.canvas);
  }

  stop() {
    this.running = false;
    this.observer.disconnect();
    cancelAnimationFrame(this.request);
  }

  /** Dessine une fois pour toutes les tuyaux, qui ne bougent pas. */
  resize() {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (!this.running || !width || !height) return;
    const ratio = Math.min(1.5, devicePixelRatio || 1);
    this.canvas.width = width * ratio;
    this.canvas.height = height * ratio;
    this.width = width;
    this.height = height;
    this.ratio = ratio;

    this.pipes = document.createElement("canvas");
    this.pipes.width = this.canvas.width;
    this.pipes.height = this.canvas.height;
    const context = this.pipes.getContext("2d");
    context.scale(ratio, ratio);
    this.layOut(context);
    cancelAnimationFrame(this.request);
    this.previous = performance.now();
    if (reducedMotion.matches) this.draw(0);
    else this.request = requestAnimationFrame((now) => this.tick(now));
  }

  layOut(context) {
    const { width, height } = this;
    const bar = document.querySelector(".topbar").offsetHeight;
    const top = bar + TOP;
    const bottom = height - 46;
    const wide = width >= 1360; // il y a de la place de chaque côté de la page

    // Mur de tôle : plaques et rivets
    context.strokeStyle = "rgba(0, 0, 0, .28)";
    context.fillStyle = "rgba(255, 190, 150, .1)";
    context.lineWidth = 2;
    for (let y = bar; y < height; y += 210) {
      for (let x = -((y / 210) % 2 | 0) * 150; x < width; x += 300) {
        context.strokeRect(x, y, 300, 210);
        for (const [dx, dy] of [[14, 14], [286, 14], [14, 196], [286, 196]]) {
          context.beginPath();
          context.arc(x + dx, y + dy, 3, 0, 2 * Math.PI);
          context.fill();
        }
      }
    }

    // Tuyaux
    pipe(context, 15, [[-30, top - 26], [width * 0.3, top - 26], [width * 0.3, bar - 20]]);
    pipe(context, 15, [[width + 30, top + 26], [width * 0.72, top + 26], [width * 0.72, bar - 20]]);
    pipe(context, 30, [[-30, top], [width + 30, top]]);
    pipe(context, 30, [[-30, bottom], [width + 30, bottom]]);
    if (wide) {
      pipe(context, 24, [[34, top], [34, bottom]]);
      pipe(context, 24, [[width - 34, top], [width - 34, bottom]]);
      pipe(context, 13, [[74, bottom], [74, height * 0.55], [34, height * 0.55]]);
      pipe(context, 13, [[width - 74, bottom], [width - 74, height * 0.45], [width - 34, height * 0.45]]);
    }
    const flanges = [0.12, 0.42, 0.62, 0.9];
    for (const share of flanges) {
      flange(context, width * share, top, 30, false);
      flange(context, width * (1 - share), bottom, 30, false);
    }
    if (wide) {
      for (const y of [height * 0.3, height * 0.7]) {
        flange(context, 34, y, 24, true);
        flange(context, width - 34, y, 24, true);
      }
    }

    // Vannes et bouches de vapeur : [x, y, taille, direction de la vapeur]
    const spots = [
      [width * 0.2, top, 25, 1], [width * 0.52, top, 25, 1], [width * 0.82, top, 25, 1],
      [width * 0.25, bottom, 25, -1], [width * 0.68, bottom, 25, -1],
    ];
    if (wide) spots.push([34, height * 0.48, 24, -1], [width - 34, height * 0.6, 24, -1]);
    this.valves = spots.map(([x, y, radius, side], i) => ({
      x, y, radius, side, angle: i, open: 0, wait: 0.6 + i * 1.1,
    }));
    this.gauges = [[width * 0.36, top], [width * 0.47, bottom]].map(([x, y], i) => ({ x, y, level: 0.4 + 0.2 * i }));
  }

  /** Ouvre toutes les vannes en même temps. */
  release() {
    if (this.running) this.valves?.forEach((valve) => (valve.open = 1.3));
  }

  tick(now) {
    const elapsed = Math.min(0.05, Math.max(0, now - this.previous) / 1000);
    this.previous = now;
    for (const valve of this.valves) {
      if (valve.open > 0) {
        valve.open -= elapsed;
        valve.angle += 3.2 * elapsed;
        if (Math.random() < 34 * elapsed) this.puffs.push(newPuff(valve));
      } else if ((valve.wait -= elapsed) <= 0) {
        valve.open = 0.7 + Math.random();
        valve.wait = 2.5 + 4 * Math.random();
      }
    }
    const pressure = this.valves.filter(({ open }) => open > 0).length / this.valves.length;
    for (const gauge of this.gauges) {
      const target = 0.85 - 0.6 * pressure + 0.04 * Math.sin(now / 90);
      gauge.level += (target - gauge.level) * Math.min(1, 3 * elapsed);
    }
    this.puffs = this.puffs.filter((puff) => (puff.age += elapsed) < PUFF_LIFE);
    this.draw();
    this.request = requestAnimationFrame((next) => this.tick(next));
  }

  draw() {
    const context = this.canvas.getContext("2d");
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    context.drawImage(this.pipes, 0, 0);
    context.scale(this.ratio, this.ratio);
    this.gauges.forEach((gauge) => drawGauge(context, gauge));
    for (const { x, y, vx, vy, size, age } of this.puffs) {
      const life = age / PUFF_LIFE;
      const travel = (1 - Math.exp(-2.4 * age)) / 2.4; // la vapeur ralentit en s'éloignant
      const width = size * (0.35 + 1.9 * life);
      context.globalAlpha = 0.5 * Math.min(1, 6 * life) * (1 - life) ** 1.4;
      context.drawImage(this.puff, x + vx * travel - width / 2, y + vy * travel - 26 * age - width / 2, width, width);
    }
    context.globalAlpha = 1;
    this.valves.forEach((valve) => drawValve(context, valve));
  }
}

function newPuff({ x, y, radius, side }) {
  return {
    x: x + (Math.random() - 0.5) * 12,
    y: y + side * radius * 0.5,
    vx: (Math.random() - 0.5) * 130,
    vy: side * (150 + 130 * Math.random()),
    size: 46 + 40 * Math.random(),
    age: 0,
  };
}

function makePuff() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, "rgba(255, 240, 228, .9)");
  gradient.addColorStop(0.5, "rgba(255, 226, 208, .35)");
  gradient.addColorStop(1, "rgba(255, 220, 200, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 96, 96);
  return canvas;
}

/** Un tuyau rond : le même tracé, de plus en plus fin et de plus en plus clair. */
function pipe(context, width, points) {
  context.lineJoin = "round";
  for (const [color, share] of COPPER) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) context.arcTo(...points[i], ...points[i + 1], width * 1.2);
    context.lineTo(...points.at(-1));
    context.strokeStyle = color;
    context.lineWidth = width * share;
    context.stroke();
  }
}

/** Une bride : le collier boulonné qui relie deux tuyaux. */
function flange(context, x, y, width, vertical) {
  context.save();
  context.translate(x, y);
  if (vertical) context.rotate(Math.PI / 2);
  const height = width * 1.5;
  for (const dx of [-9, 1]) {
    context.fillStyle = "#4a2113";
    context.fillRect(dx, -height / 2, 8, height);
    context.fillStyle = "#c98052";
    context.fillRect(dx + 1.5, -height / 2 + 2, 3, height - 4);
  }
  context.restore();
}

function drawValve(context, { x, y, radius, angle }) {
  context.save();
  context.translate(x, y);
  context.fillStyle = "rgba(0, 0, 0, .35)";
  circle(context, 2, 5, radius);
  context.fill();
  context.rotate(angle);
  context.lineCap = "round";
  for (const [color, width] of [["#6f1512", radius * 0.32], ["#e0392f", radius * 0.2]]) {
    context.strokeStyle = color;
    context.lineWidth = width;
    circle(context, 0, 0, radius * 0.84);
    context.stroke();
    context.beginPath();
    for (let k = 0; k < 5; k++) {
      const a = (2 * Math.PI * k) / 5;
      context.moveTo(0, 0);
      context.lineTo(0.8 * radius * Math.cos(a), 0.8 * radius * Math.sin(a));
    }
    context.stroke();
  }
  context.fillStyle = "#f2c27a";
  circle(context, 0, 0, radius * 0.24);
  context.fill();
  context.restore();
}

function drawGauge(context, { x, y, level }) {
  context.fillStyle = "#c98052";
  circle(context, x, y, 27);
  context.fill();
  context.fillStyle = "#fff1dd";
  circle(context, x, y, 22);
  context.fill();
  context.lineWidth = 5;
  context.lineCap = "butt";
  for (const [color, from, to] of [["#5b8c4a", 0, 0.55], ["#f0a22e", 0.55, 0.8], ["#d8342b", 0.8, 1]]) {
    context.strokeStyle = color;
    context.beginPath();
    context.arc(x, y, 17, Math.PI * (0.8 + 1.4 * from), Math.PI * (0.8 + 1.4 * to));
    context.stroke();
  }
  const angle = Math.PI * (0.8 + 1.4 * Math.max(0, Math.min(1, level)));
  context.strokeStyle = "#2a1104";
  context.lineWidth = 3;
  context.lineCap = "round";
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(x + 15 * Math.cos(angle), y + 15 * Math.sin(angle));
  context.stroke();
}

function circle(context, x, y, radius) {
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
}
