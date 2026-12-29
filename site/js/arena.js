/** Onglet Arène : le tournoi par défaut, ou un duel. */

import { showBracket } from "./bracket.js";
import { showDuel } from "./duel.js";

export function showArena(container, [mode, ...params]) {
  return mode === "duel" ? showDuel(container, params) : showBracket(container, params);
}
