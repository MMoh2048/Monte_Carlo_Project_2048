/** Arène, mode tournoi : l'arbre électronique, le suivi d'un match et le classement final. */

import { Board, reducedMotion } from "./board.js";
import { drawCircuit } from "./circuit.js";
import { addSpeedButtons, AGENT_COLORS, arenaHeader, markSpeed, setAddress } from "./controls.js";
import { agentName, findAgent, formatNumber, loadGame, loadIndex } from "./data.js";
import { replay } from "./game.js";
import { keys } from "./keys.js";
import { drawTournament, isCompetitor, matchLength, matchState, ROUNDS } from "./tournament.js";

const SPEEDS = [[6, "×1"], [18, "×3"], [48, "×8"], [120, "×20"]]; // coups par seconde
const TREE_WIDTH = 1360;
const NEXT_LABELS = ["Passer aux quarts de finale", "Passer aux demi-finales", "Passer à la finale", "Voir le champion", "Nouveau tournoi"];
const FINAL = ROUNDS.length - 1;
const DONE = ROUNDS.length; // numéro de l'étape qui suit la finale

// Place de chaque match : la moitié gauche du tableau, puis la moitié droite, et la finale au centre
const both = (left, width) => [left, TREE_WIDTH - left - width];
const PLACES = [
  both(0, 200).flatMap((x) => [0, 216, 432, 648].map((y) => ({ x, y, width: 200, height: 200 }))),
  both(244, 220).flatMap((x) => [40, 602].map((y) => ({ x, y, width: 220, height: 206 }))),
  both(244, 220).map((x) => ({ x, y: 318, width: 220, height: 212 })),
  [{ x: 520, y: 288, width: 320, height: 272 }],
];
const MATCH_NAMES = ["Huitième", "Quart", "Demi-finale", "Finale"];
const WINNER_OF = ["", "Vainqueur du huitième", "Vainqueur du quart", "Vainqueur de la demi-finale"];
PLACES.forEach((places, r) =>
  places.forEach((place, m) => {
    place.name = r === FINAL ? "Finale" : `${MATCH_NAMES[r]} ${m + 1}`;
    if (r) place.waiting = [1, 2].map((i) => `${WINNER_OF[r]} ${2 * m + i}`);
  }),
);

const TEMPLATE = `
  <div class="arena tournament">
    <div class="arena-top">
      ${arenaHeader("tournoi")}
      <div class="tournament-controls">
        <button class="button main" data-id="play">Pause</button>
        <div class="speeds" role="group" aria-label="Vitesse"></div>
        <button class="button" data-id="next"></button>
      </div>
    </div>
    <div class="tree-frame" data-id="tree"><div class="tree-canvas">${drawCircuit()}</div></div>
    <section class="ranking" data-id="ranking" hidden></section>
    <section class="spectator" data-id="spectator" hidden>
      <div class="spectator-top">
        <h2 data-id="spectator-title"></h2>
        <button class="button" data-id="back">Retour à l'arbre du tournoi</button>
      </div>
      <div class="spectator-boards">
        ${[0, 1].map((i) => `
          <div data-player="${i}" style="--agent: ${AGENT_COLORS[i]}">
            <div class="spectator-name"><strong data-part="name"></strong><span data-part="points"></span></div>
            <canvas class="board"></canvas>
            <output data-part="score"></output>
          </div>`).join("")}
      </div>
    </section>
  </div>`;

const CARD = `
  <div class="match-title"><strong data-part="match"></strong><span data-part="state"></span></div>
  <div class="match-waiting" data-part="waiting"></div>
  <div class="match-boards">
    ${[0, 1].map((i) => `
      <div data-player="${i}" style="--agent: ${AGENT_COLORS[i]}">
        <canvas class="board"></canvas>
        <div class="match-name" data-part="name"></div>
        <div class="match-score"><span data-part="score"></span><b data-part="points"></b></div>
      </div>`).join("")}
  </div>
  <button class="match-open"></button>`;

/** Les deux plateaux d'un match, avec noms, points et scores. */
class MatchView {
  constructor(element, names) {
    this.names = names;
    this.sides = [0, 1].map((i) => {
      const root = element.querySelector(`[data-player="${i}"]`);
      const part = (name) => root.querySelector(`[data-part="${name}"]`);
      const board = new Board(root.querySelector("canvas"), keys(AGENT_COLORS[i]));
      return { root, board, name: part("name"), points: part("points"), score: part("score"), shown: null };
    });
  }

  /** `frames` : les images des deux parties en cours. */
  show(match, state, frames, { formatPoints, outcome, duration, end: endLabel = "" }) {
    this.sides.forEach((side, i) => {
      const end = frames[i].length - 1;
      const move = Math.min(state.move, end);
      const frame = frames[i][move];
      if (side.agent !== match.agents[i]) side.name.innerHTML = this.names(match.agents[i]);
      side.agent = match.agents[i];
      side.points.textContent = formatPoints(state.points[i]);
      side.score.textContent = state.finished
        ? outcome(match.winner === match.agents[i])
        : formatNumber(frame.score) + (move === end ? endLabel : "");
      side.root.classList.toggle("loser", state.finished && match.winner !== match.agents[i]);
      if (side.shown !== frame) side.board.show(frame, duration);
      side.shown = frame;
    });
  }

  destroy() {
    this.sides.forEach(({ board }) => board.destroy());
  }
}

/** `params` vient de l'adresse : [numéro du tournoi], facultatif. */
export async function showBracket(container, params) {
  const { players } = await loadIndex();
  container.innerHTML = TEMPLATE;
  const part = (id) => container.querySelector(`[data-id="${id}"]`);
  const treeCanvas = container.querySelector(".tree-canvas");
  const speeds = container.querySelector(".speeds");
  const shortName = (key, separator = "<br>") => {
    const { short, detail } = findAgent(key);
    return `${short}${separator}${detail}`;
  };

  let rounds = null; // les matchs de chaque tour
  let round = 0;
  let elapsed = 0; // coups joués depuis le début du tour
  let playing = false;
  let loading = true;
  let speed = SPEEDS[2][0];
  let watched = null; // match suivi en spectateur : [tour, numéro]
  let clock = 0;
  let previous = 0;
  let request = 0;
  const saved = new Map(); // parties téléchargées
  const current = new Map(); // images des parties affichées, une paire par match

  // Les cartes des quinze matchs
  const cards = PLACES.map((places, r) =>
    places.map((place, m) => {
      const element = document.createElement("article");
      element.className = r === FINAL ? "match final" : "match";
      element.style.cssText = `left:${place.x}px;top:${place.y}px;width:${place.width}px;height:${place.height}px`;
      element.innerHTML = CARD;
      element.querySelector('[data-part="match"]').textContent = place.name;
      const button = element.querySelector("button");
      button.setAttribute("aria-label", `Regarder : ${place.name}`);
      button.addEventListener("click", () => watch([r, m]));
      treeCanvas.append(element);
      return { element, button, view: new MatchView(element, (key) => shortName(key)), state: element.querySelector('[data-part="state"]'),
        waiting: element.querySelector('[data-part="waiting"]'), trace: container.querySelector(`[data-trace="${r}-${m}"]`) };
    }),
  );
  const spectator = new MatchView(part("spectator"), agentName);

  const roundLength = () => Math.max(...rounds[round].map(matchLength));
  const roundOver = () => round < DONE && elapsed >= roundLength();

  /** Images des deux parties en cours d'un match, relues seulement quand la partie change. */
  function framesOf(key, match, gameIndex) {
    let entry = current.get(key);
    if (entry?.gameIndex !== gameIndex) {
      const { seed } = match.games[gameIndex];
      entry = { gameIndex, frames: match.agents.map((agent) => replay(saved.get(`${agent}/${seed}`))) };
      current.set(key, entry);
    }
    return entry.frames;
  }

  function stateLabel(match, state) {
    if (state.finished) return "Terminé";
    if (state.gameOver && match.games[state.game].winner < 0) return "Égalité, on rejoue";
    const number = state.game + 1;
    return `Partie ${number}${number <= match.bestOf ? ` sur ${match.bestOf}` : ""}`;
  }

  function outcomeOf(r) {
    return (won) => (r === FINAL ? (won ? "Champion" : "Finaliste") : won ? "Qualifié" : "Éliminé");
  }

  /** Met à jour les matchs. `animate` : faire glisser les tuiles. */
  function update(animate = false) {
    if (loading) return;
    const duration = animate && speed < 10 ? 110 : 0;
    cards.forEach((matches, r) =>
      matches.forEach((card, m) => {
        const ready = r <= round;
        const match = rounds[r][m];
        card.element.classList.toggle("ready", ready);
        card.button.hidden = !ready;
        if (!ready) {
          // Le nom d'un qualifié apparaît dès que son match est fini.
          const names = PLACES[r][m].waiting.map((text, i) => {
            const source = r - 1 === round && matchState(rounds[r - 1][2 * m + i], elapsed).finished;
            return source ? shortName(rounds[r - 1][2 * m + i].winner, ", ") : text;
          });
          card.state.textContent = "En attente";
          card.waiting.innerHTML = `<span>${names[0]}</span><span>contre</span><span>${names[1]}</span>`;
          card.trace.setAttribute("class", "trace");
          return;
        }
        const state = matchState(match, r < round ? Infinity : elapsed);
        card.element.classList.toggle("live", !state.finished);
        card.state.textContent = stateLabel(match, state);
        card.trace.setAttribute("class", `trace ${state.finished ? "won" : "live"}`);
        const isWatched = watched?.[0] === r && watched[1] === m;
        if (watched && !isWatched) return; // caché : inutile de dessiner
        const frames = framesOf(`${r}-${m}`, match, state.game);
        if (isWatched) {
          part("spectator-title").textContent = `${PLACES[r][m].name}, ${stateLabel(match, state).toLowerCase()}`;
          spectator.show(match, state, frames, {
            duration, outcome: outcomeOf(r), end: ", fini",
            formatPoints: (points) => `${points} ${points > 1 ? "parties gagnées" : "partie gagnée"}`,
          });
        } else {
          card.view.show(match, state, frames, { duration, outcome: outcomeOf(r), formatPoints: String });
        }
      }),
    );
  }

  /** Titre, boutons et parties visibles de la page. */
  function updatePage() {
    const over = roundOver();
    const done = round === DONE;
    const final = rounds?.[FINAL][0];
    part("title").textContent = done ? `${agentName(final.winner)} remporte le tournoi` : ROUNDS[round].name;
    part("subtitle").textContent = loading
      ? "Chargement des parties."
      : done
        ? `Victoire en finale, ${Math.max(...final.points)} parties à ${Math.min(...final.points)}.`
        : over
          ? "Tous les matchs sont finis. Passe au tour suivant quand tu veux."
          : watched
            ? "Les autres matchs continuent pendant que tu regardes."
            : round === FINAL
              ? "Le meilleur score gagne la partie. Il faut 3 parties pour gagner le tournoi."
              : "Le meilleur score gagne la partie, 2 parties gagnent le match. Clique sur un match pour le suivre.";
    part("play").textContent = playing ? "Pause" : over ? "Revoir" : "Lecture";
    part("play").hidden = speeds.hidden = done;
    part("play").disabled = part("next").disabled = loading;
    part("next").textContent = NEXT_LABELS[round];
    part("next").classList.toggle("strong", over || done);
    part("tree").hidden = Boolean(watched);
    part("spectator").hidden = !watched;
    part("ranking").hidden = !done || Boolean(watched);
    markSpeed(speeds, speed);
  }

  function setPlaying(value) {
    cancelAnimationFrame(clock);
    if (value && roundOver()) elapsed = 0; // « Revoir »
    playing = value;
    if (playing) {
      previous = performance.now();
      clock = requestAnimationFrame(tick);
    }
    update();
    updatePage();
  }

  function tick(now) {
    const before = Math.floor(elapsed);
    elapsed += (Math.min(250, Math.max(0, now - previous)) * speed) / 1000;
    previous = now;
    if (roundOver()) {
      if (round === FINAL) startRound(DONE);
      else setPlaying(false);
      return;
    }
    if (Math.floor(elapsed) !== before) update(true);
    clock = requestAnimationFrame(tick);
  }

  function watch(match) {
    watched = match;
    update();
    updatePage();
    (watched ? part("back") : part("play")).focus({ preventScroll: true });
  }

  /** Télécharge les parties d'un tour, puis le lance. */
  async function startRound(next) {
    const asked = ++request;
    cancelAnimationFrame(clock);
    playing = false;
    round = next;
    elapsed = 0;
    if (round === DONE) {
      showRanking();
    } else {
      watched = null;
      loading = true;
      updatePage();
      const files = rounds[round].flatMap(({ agents, games }) =>
        games.flatMap(({ seed }) => agents.map((agent) => [agent, seed])),
      );
      try {
        await Promise.all(
          files.map(async ([agent, seed]) => {
            const key = `${agent}/${seed}`;
            if (!saved.has(key)) saved.set(key, await loadGame(agent, seed));
          }),
        );
      } catch (error) {
        console.error(error);
        if (asked === request) part("subtitle").textContent = "Les parties n'ont pas pu être chargées. Recharge la page.";
        return;
      }
      if (asked !== request) return;
      loading = false;
    }
    setPlaying(round < DONE && !reducedMotion.matches);
  }

  function startTournament(number) {
    setAddress(`#arene/tournoi/${number}`);
    rounds = drawTournament(players, number);
    saved.clear();
    current.clear();
    return startRound(0);
  }

  /** Le vrai classement, sur toutes les parties des expériences. */
  function showRanking() {
    const champion = rounds[FINAL][0].winner;
    const ranking = Object.entries(players)
      .filter(([agent]) => isCompetitor(agent))
      .map(([agent, { all_scores: scores }]) => ({ agent, count: scores.length, mean: scores.reduce((a, b) => a + b) / scores.length }))
      .sort((a, b) => b.mean - a.mean);
    const place = ranking.findIndex(({ agent }) => agent === champion) + 1;
    part("ranking").innerHTML = `
      <div>
        <h2>Le vrai classement, sur ${ranking[0].count} parties par agent</h2>
        <p>Un match se joue en quelques parties, donc la chance compte beaucoup.
          Au score moyen, le champion du jour est ${place === 1 ? "bien premier" : `${place}<sup>e</sup>`}.</p>
      </div>
      <ol>${ranking.map(({ agent, mean }) => `
        <li${agent === champion ? ' class="champion"' : ""}>
          <span>${agentName(agent)}</span>
          <span class="bar"><i style="width: ${(100 * mean) / ranking[0].mean}%"></i></span>
          <strong>${formatNumber(Math.round(mean))}</strong>
        </li>`).join("")}</ol>`;
  }

  // L'arbre rétrécit un peu avec la fenêtre, puis défile.
  const observer = new ResizeObserver(([entry]) => {
    if (!entry.contentRect.width) return;
    const scale = Math.max(0.72, Math.min(1, entry.contentRect.width / TREE_WIDTH));
    treeCanvas.style.setProperty("--scale", scale);
  });
  observer.observe(part("tree"));

  addSpeedButtons(speeds, SPEEDS, (value) => {
    speed = value;
    updatePage();
  });
  part("play").addEventListener("click", () => setPlaying(!playing));
  part("back").addEventListener("click", () => watch(null));
  part("next").addEventListener("click", () => {
    if (round < DONE) startRound(round + 1);
    else startTournament(newNumber());
  });
  const asked = Number(params[0]);
  await startTournament(Number.isInteger(asked) && asked > 0 ? asked : newNumber());

  return () => {
    request += 1;
    cancelAnimationFrame(clock);
    observer.disconnect();
    cards.flat().forEach(({ view }) => view.destroy());
    spectator.destroy();
  };
}

const newNumber = () => 1 + Math.floor(Math.random() * 9999);
