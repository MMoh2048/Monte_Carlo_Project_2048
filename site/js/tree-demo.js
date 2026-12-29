/** La démonstration du cours sur UCT naïf : l'arbre pousse, une phase à la fois. */

import { reducedMotion } from "./board.js";
import { formatNumber } from "./data.js";
import { NaiveTree } from "./search.js";
import { BRANCHES } from "./tree.js";

const TOTAL = 400;
const PER_FRAME = 4;
const PHASES = ["Sélection", "Expansion", "Simulation", "Remontée"];
const [WIDTH, HEIGHT] = [720, 400];

const TEMPLATE = `
  <div class="demo">
    <ol class="phases">${PHASES.map((name) => `<li>${name}</li>`).join("")}</ol>
    <svg class="growing-tree" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="L'arbre des grilles explorées"></svg>
    <p class="demo-text" data-id="text" aria-live="polite"></p>
    <div class="directions" data-id="directions"></div>
    <div class="demo-buttons">
      <button class="button" data-id="phase">Phase suivante</button>
      <button class="button" data-id="one">Une simulation entière</button>
      <button class="button" data-id="all">Aller jusqu'à ${TOTAL}</button>
      <button class="button" data-id="reset">Recommencer</button>
    </div>
  </div>`;

const rankOf = (action) => BRANCHES.findIndex((branch) => branch.action === action);
const nameOf = (action) => BRANCHES[rankOf(action)].name.toLowerCase();

/** Place l'arbre en éventail, la racine en bas : chaque branche reçoit un angle selon sa taille. */
function layOut(root) {
  const weigh = (node) => (node.weight = Math.max(1, node.children.reduce((sum, child) => sum + weigh(child), 0)));
  weigh(root);
  const nodes = [];
  const place = (node, x, y, from, to, depth) => {
    Object.assign(node, { x, y, depth });
    nodes.push(node);
    const children = [...node.children].sort((a, b) => rankOf(a.action) - rankOf(b.action));
    const share = (child) => child.weight ** 0.7;
    const sum = children.reduce((total, child) => total + share(child), 0);
    let start = from;
    for (const child of children) {
      const end = start + ((to - from) * share(child)) / sum;
      const angle = (start + end) / 2;
      const length = 92 * 0.84 ** depth;
      place(child, x + length * Math.sin(angle), y - length * Math.cos(angle), angle - (end - start) * 0.75, angle + (end - start) * 0.75, depth + 1);
      start = end;
    }
  };
  place(root, 0, 0, -1.25, 1.25, 0);
  const reach = Math.max(1, ...nodes.map(({ x }) => Math.abs(x))) / (WIDTH / 2 - 14);
  const height = Math.max(1, ...nodes.map(({ y }) => -y)) / (HEIGHT - 34);
  const scale = 1 / Math.max(0.75, reach, height);
  for (const node of nodes) {
    node.x = WIDTH / 2 + node.x * scale;
    node.y = HEIGHT - 16 + node.y * scale;
  }
  return nodes;
}

function drawNodes(root, active) {
  const nodes = layOut(root);
  const path = new Set();
  for (let node = active; node; node = node.parent) path.add(node);
  const size = Math.max(2.6, 9 - nodes.length / 14);
  const lines = nodes.filter(({ parent }) => parent).map((node) => {
    const width = Math.max(1.4, Math.min(15, 1.6 * Math.sqrt(Math.max(1, node.visits))));
    const color = path.has(node) ? "#e08a1e" : "#6a4324";
    return `<path d="M${node.parent.x.toFixed(1)} ${node.parent.y.toFixed(1)}L${node.x.toFixed(1)} ${node.y.toFixed(1)}" stroke="${color}" stroke-width="${width.toFixed(1)}"/>`;
  });
  const dots = nodes.filter((node) => node.parent && (node.children.length === 0 || nodes.length < 40)).map((node) =>
    `<circle cx="${node.x.toFixed(1)}" cy="${node.y.toFixed(1)}" r="${(node === active ? size * 1.5 : size).toFixed(1)}" fill="${path.has(node) ? "#f0a02a" : "#4b8a36"}"/>`);
  return `
    <path d="M${WIDTH / 2 - 150} ${HEIGHT}Q${WIDTH / 2} ${HEIGHT - 26} ${WIDTH / 2 + 150} ${HEIGHT}Z" fill="#a9cf78"/>
    <g fill="none" stroke-linecap="round">${lines.join("")}</g>${dots.join("")}
    <circle cx="${WIDTH / 2}" cy="${HEIGHT - 16}" r="9" fill="#6a4324"/>`;
}

export function showTreeDemo(container, cells) {
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  let tree, phase, node, score, text, clock = 0;

  function describePath(from) {
    const names = [];
    for (let current = from; current.parent; current = current.parent) names.unshift(nameOf(current.action));
    return names.join(", puis ");
  }

  /** Fait une phase et prépare la phrase qui la raconte. */
  function advance() {
    phase = (phase + 1) % 4;
    if (phase === 0) {
      node = tree.select();
      text = node.parent
        ? `L'agent suit la meilleure note UCB à chaque étage : ${describePath(node)}. Il s'arrête ici, car un coup n'a pas encore été essayé.`
        : "L'agent part de la grille actuelle. Un coup n'a pas encore été essayé, donc il s'arrête là.";
    } else if (phase === 1) {
      node = tree.expand(node);
      text = `Il essaie ${nameOf(node.action)}. Un ${2 ** node.cells[node.spawned]} apparaît : cette grille devient une nouvelle feuille de l'arbre.`;
    } else if (phase === 2) {
      score = tree.simulate(node);
      text = `Depuis cette feuille, il termine la partie au hasard. Score depuis la grille de départ : ${formatNumber(score)} points.`;
    } else {
      tree.update(node, score);
      text = `Ces ${formatNumber(score)} points comptent pour toutes les branches du chemin. Chacune a une visite de plus.`;
    }
  }

  const count = () => tree.root.visits;

  function draw(running = false) {
    const done = count() >= TOTAL && phase === 3;
    container.querySelector(".growing-tree").innerHTML = drawNodes(tree.root, done || running ? null : node);
    container.querySelectorAll(".phases li").forEach((item, i) => item.classList.toggle("current", !done && !running && i === phase));
    const best = count() ? tree.best() : null;
    part("directions").innerHTML = BRANCHES.map(({ action, name }) => {
      const child = tree.root.children.find((candidate) => candidate.action === action);
      const lines = child?.visits
        ? [`${child.visits} ${child.visits > 1 ? "visites" : "visite"}`, `${formatNumber(Math.round(child.total / child.visits))} points`]
        : ["0 visite", ""];
      return `<div class="${done && child === best ? "chosen" : ""}"><strong>${name}</strong><span>${lines[0]}</span><span>${lines[1]}</span></div>`;
    }).join("");
    for (const id of ["phase", "one", "all"]) part(id).disabled = done;
    if (running) part("text").textContent = "Simulations en cours.";
    else if (done) {
      const depth = Math.max(...layOut(tree.root).map((item) => item.depth));
      part("text").textContent = `${TOTAL} simulations. L'arbre a poussé du côté des bons coups et regarde jusqu'à ${depth} coups en avance. ${BRANCHES[rankOf(best.action)].name} est la branche la plus visitée : l'agent jouerait ${nameOf(best.action)}.`;
    } else part("text").textContent = text;
  }

  function finishSimulation() {
    do advance(); while (phase !== 3);
  }

  function restart() {
    cancelAnimationFrame(clock);
    tree = new NaiveTree(cells, 1);
    phase = 3; // la prochaine phase est la première
    node = null;
    text = "L'arbre n'a encore que sa racine : la grille actuelle. Avance phase par phase pour le voir pousser.";
    draw();
    container.querySelectorAll(".phases li").forEach((item) => item.classList.remove("current"));
  }

  function runAll() {
    cancelAnimationFrame(clock);
    if (phase !== 3) finishSimulation();
    const step = () => {
      const goal = reducedMotion.matches ? TOTAL : Math.min(TOTAL, count() + PER_FRAME);
      while (count() < goal) tree.step();
      draw(count() < TOTAL);
      if (count() < TOTAL) clock = requestAnimationFrame(step);
    };
    step();
  }

  const on = (id, action) => part(id).addEventListener("click", () => {
    cancelAnimationFrame(clock);
    action();
  });
  on("phase", () => { advance(); draw(); });
  on("one", () => { finishSimulation(); draw(); });
  on("all", runAll);
  on("reset", restart);
  restart();
  return () => cancelAnimationFrame(clock);
}
