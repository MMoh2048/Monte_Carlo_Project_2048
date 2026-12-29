/**
 * Flat UCB et UCT naïf dans le navigateur, pour les cours. Mêmes règles que flat_ucb.py et
 * uct_naive.py : les scores sont ramenés entre 0 et 1, et le coup joué est le plus visité.
 */

import { DOWN, LEFT, move, RIGHT, spawnTile, UP } from "./game.js";
import { playToEnd, simulate } from "./rollout.js";

const legalActions = (cells) => [LEFT, RIGHT, UP, DOWN].filter((action) => move(cells, action).changed);

/** Le plus petit et le plus grand score vus pendant une décision. */
class Range {
  low = Infinity;
  high = -Infinity;

  add(score) {
    this.low = Math.min(this.low, score);
    this.high = Math.max(this.high, score);
  }

  normalize(value) {
    return this.high === this.low ? 0 : (value - this.low) / (this.high - this.low);
  }
}

/** Les deux parties de la note UCB d'un choix : sa moyenne ramenée entre 0 et 1, et son bonus. */
function ucb({ visits, total }, parentVisits, range, c) {
  return { mean: range.normalize(total / visits), bonus: c * Math.sqrt(Math.log(parentVisits) / visits) };
}

const mostVisited = (items) =>
  items.reduce((best, item) =>
    item.visits > best.visits || (item.visits === best.visits && item.total > best.total) ? item : best,
  );

export class FlatUCB {
  constructor(cells, c, random = Math.random) {
    Object.assign(this, { cells, c, random });
    this.range = new Range();
    this.count = 0;
    this.arms = legalActions(cells).map((action) => ({ action, visits: 0, total: 0 }));
  }

  /** La note de chaque direction. Null tant qu'elle n'a pas été essayée. */
  scores() {
    return this.arms.map((arm) => (arm.visits ? ucb(arm, this.count, this.range, this.c) : null));
  }

  /** La direction qui recevra la prochaine simulation. */
  next() {
    const untried = this.arms.find(({ visits }) => visits === 0);
    if (untried) return untried;
    const scores = this.scores().map(({ mean, bonus }) => mean + bonus);
    return this.arms[scores.indexOf(Math.max(...scores))];
  }

  step() {
    const arm = this.next();
    const points = simulate(this.cells, arm.action, this.random);
    arm.visits += 1;
    arm.total += points;
    this.count += 1;
    this.range.add(points);
  }

  best() {
    return mostVisited(this.arms);
  }
}

function newNode(cells, gain = 0, parent = null, action = null, spawned = null) {
  return { cells, gain, parent, action, spawned, untried: legalActions(cells), children: [], visits: 0, total: 0 };
}

/** UCT naïf, une phase à la fois. */
export class NaiveTree {
  constructor(cells, c, random = Math.random) {
    Object.assign(this, { c, random });
    this.range = new Range();
    this.root = newNode(cells);
  }

  /** Phase 1 : descendre par UCB jusqu'à une grille où un coup n'a pas encore été essayé. */
  select() {
    let node = this.root;
    while (node.untried.length === 0 && node.children.length > 0) {
      const scores = node.children.map((child) => {
        const { mean, bonus } = ucb(child, node.visits, this.range, this.c);
        return mean + bonus;
      });
      node = node.children[scores.indexOf(Math.max(...scores))];
    }
    return node;
  }

  /** Phase 2 : essayer un nouveau coup et garder la grille obtenue, avec sa tuile. */
  expand(node) {
    if (node.untried.length === 0) return node; // fin de partie
    const action = node.untried.splice(Math.floor(this.random() * node.untried.length), 1)[0];
    const { cells, reward } = move(node.cells, action);
    const next = spawnTile(cells, this.random);
    const child = newNode(next.cells, node.gain + reward, node, action, next.spawned);
    node.children.push(child);
    return child;
  }

  /** Phase 3 : finir la partie au hasard. Le score compte les points depuis la grille de départ. */
  simulate(node) {
    return node.gain + playToEnd(node.cells, this.random);
  }

  /** Phase 4 : ajouter le score à toutes les grilles du chemin. */
  update(node, score) {
    this.range.add(score);
    for (let current = node; current; current = current.parent) {
      current.visits += 1;
      current.total += score;
    }
  }

  step() {
    const node = this.expand(this.select());
    this.update(node, this.simulate(node));
  }

  best() {
    return mostVisited(this.root.children);
  }
}
