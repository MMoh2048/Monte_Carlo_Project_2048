/** Onglet Jouer : deviner le coup de l'agent, jouer contre lui, ou défier le champion. */

import { showGuess } from "./guess.js";
import { showVersus } from "./versus.js";

export function showPlay(container, [mode, ...params]) {
  if (mode === "champion") return showVersus(container, params, true);
  return mode === "contre" ? showVersus(container, params) : showGuess(container);
}
