/** Point d'entrée : la barre d'onglets et le passage d'un onglet à l'autre. */

import { showArena } from "./arena.js";
import { reducedMotion } from "./board.js";
import { Doors } from "./doors.js";
import { dropTiles } from "./falling.js";
import { Grass } from "./grass.js";
import { showObserver } from "./observer.js";
import { showPlay } from "./play.js";
import { showResults } from "./results.js";
import { Steam } from "./steam.js";
import { showUnderstand } from "./understand.js";

const STEAM_ROOM = "steam-room"; // la salle du champion, un monde à part dans l'onglet Jouer

// `show` manque tant que l'onglet n'est pas codé.
const TABS = [
  { key: "observer", name: "Observer", world: "park", show: showObserver,
    icon: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6" },
  { key: "comprendre", name: "Comprendre", world: "park", show: showUnderstand,
    icon: "M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13M15.5 15.5L21 21" },
  { key: "arene", name: "Arène", world: "control-room", show: showArena,
    icon: "M2 7h8v10H2zM14 7h8v10h-8zM12 3v3M12 18v3" },
  { key: "jouer", name: "Jouer", world: "control-room", show: showPlay,
    icon: "M7 7h10a5 5 0 0 1 5 5.5c0 3-1 5.5-3 5.5-1.8 0-2.5-3-4-3H9c-1.5 0-2.2 3-4 3-2 0-3-2.5-3-5.5A5 5 0 0 1 7 7M7 10v3M5.5 11.5h3M16 11.5h.01" },
  { key: "resultats", name: "Résultats", world: "control-room", show: showResults,
    icon: "M6 3h12M7.5 3v15.5a2.5 2.5 0 0 0 2.5 2.5h4a2.5 2.5 0 0 0 2.5-2.5V3M7.5 11h9M13.5 7.5h3M13.5 15h3" },
  { key: "faq", name: "FAQ", world: "park",
    icon: "M12 2.5a9.5 9.5 0 1 0 0 19a9.5 9.5 0 1 0 0-19M9.2 9.2a2.9 2.9 0 1 1 4.3 2.5c-1 .6-1.5 1.1-1.5 2.1M12 17.2h.01" },
];

const view = document.getElementById("view");
const nav = document.getElementById("tabs");
const grass = new Grass(document.getElementById("grass"));
const steam = new Steam(document.getElementById("steam"));
const doors = new Doors();

nav.innerHTML = TABS.map(
  ({ key, name, icon }) => `
    <a href="#${key}">
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icon}"/></svg>
      <span>${name}</span>
    </a>`,
).join("");

function showNotice(title, text) {
  const notice = document.createElement("section");
  notice.className = "panel notice";
  const heading = document.createElement("h1");
  heading.textContent = title;
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  notice.append(heading, paragraph);
  view.replaceChildren(notice);
}

let close = null; // arrête l'onglet affiché
let visit = 0;
let shown = null; // onglet affiché
let shownWorld = null;

/** L'adresse a la forme #onglet/paramètre/paramètre. */
async function showTab() {
  const [key, ...params] = decodeURIComponent(location.hash.slice(1)).split("/");
  const tab = TABS.find((candidate) => candidate.key === key) ?? TABS[0];
  const world = tab.key === "jouer" && params[0] === "champion" ? STEAM_ROOM : tab.world;
  const current = ++visit;

  if (shown && shownWorld !== world && !reducedMotion.matches) {
    if (world === STEAM_ROOM) await dropTiles(); // le jeu s'effondre avant d'entrer chez le champion
    if (current !== visit) return;
    await doors.close([world, shownWorld].includes(STEAM_ROOM) ? "steam" : "control");
    if (current !== visit) return; // on a encore changé d'onglet : la visite suivante prend le relais
  }
  close?.();
  close = null;
  const container = document.createElement("div"); // un conteneur neuf par visite
  container.className = "tab";
  view.replaceChildren(container);
  if (shown !== tab || shownWorld !== world) scrollTo(0, 0);
  shown = tab;
  shownWorld = world;
  document.title = `${tab.name}, 2048 Monte Carlo`;
  document.body.className = world;
  nav.querySelectorAll("a").forEach((link) => {
    if (link.hash === `#${tab.key}`) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  if (tab.world === "park") grass.start(tab.key === "observer" ? 1 : 0.4);
  else grass.stop();
  if (world === STEAM_ROOM) steam.start();
  else steam.stop();

  if (!tab.show) {
    showNotice(tab.name, "Bientôt : cet onglet est en construction.");
    doors.open();
    return;
  }
  try {
    const stop = await tab.show(container, params);
    if (current === visit) close = stop;
    else stop(); // on a changé d'onglet pendant le chargement
  } catch (error) {
    console.error(error);
    if (current === visit) {
      showNotice("Les parties n'ont pas pu être chargées", "Vérifie que site/data/index.json existe, puis recharge la page.");
    }
  }
  if (current === visit) doors.open();
}

addEventListener("hashchange", showTab);
showTab();
