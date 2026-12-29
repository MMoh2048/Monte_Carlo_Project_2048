/** Jouer une direction : boutons fléchés, clavier et glissement du doigt. */

import { DOWN, LEFT, RIGHT, UP } from "./game.js";
import { DIRECTION_NAMES } from "./puzzles.js";

const ROTATIONS = { [LEFT]: -90, [UP]: 0, [RIGHT]: 90, [DOWN]: 180 };
const PLACES = { [LEFT]: "left", [UP]: "up", [RIGHT]: "right", [DOWN]: "down" };
const KEYS = { ArrowLeft: LEFT, ArrowUp: UP, ArrowRight: RIGHT, ArrowDown: DOWN };
const MIN_SWIPE = 24; // en pixels

/** Les quatre boutons, dans l'ordre du clavier. La page les place avec `data-place`. */
export function arrowButtons() {
  return [LEFT, UP, DOWN, RIGHT].map((action) => `
    <button class="arrow" data-action="${action}" data-place="${PLACES[action]}" aria-label="${DIRECTION_NAMES[action]}">
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4"
        stroke-linecap="round" stroke-linejoin="round" style="transform: rotate(${ROTATIONS[action]}deg)"><path d="M12 20V5M5 12l7-7 7 7"/></svg>
    </button>`).join("");
}

/** Appelle `play(action)` pour chaque direction jouée. Renvoie une fonction qui arrête l'écoute. */
export function listenMoves(container, board, play) {
  container.querySelectorAll("[data-action]").forEach((button) =>
    button.addEventListener("click", () => play(Number(button.dataset.action))),
  );

  const onKey = (event) => {
    const action = KEYS[event.key];
    if (action === undefined || event.target.closest?.("select, input")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return; // raccourcis du navigateur
    event.preventDefault(); // la page ne défile pas
    play(action);
  };
  addEventListener("keydown", onKey);

  let start = null;
  board.classList.add("swipe");
  board.addEventListener("pointerdown", (event) => {
    start = [event.clientX, event.clientY];
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener("pointercancel", () => (start = null));
  board.addEventListener("pointerup", (event) => {
    if (!start) return;
    const [dx, dy] = [event.clientX - start[0], event.clientY - start[1]];
    start = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < MIN_SWIPE) return;
    if (Math.abs(dx) > Math.abs(dy)) play(dx < 0 ? LEFT : RIGHT);
    else play(dy < 0 ? UP : DOWN);
  });
  return () => removeEventListener("keydown", onKey);
}
