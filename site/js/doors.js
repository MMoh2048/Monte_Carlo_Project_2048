/** Les portes de la salle de contrôle, fermées le temps de passer d'un monde à l'autre. */

const MOVE = 650; // durée de fermeture ou d'ouverture, en millisecondes
const WAIT = 350; // temps de pause au rouge, puis au turquoise

const panel = (side) => `
  <div class="door ${side}">
    <div class="door-edge"></div><div class="door-plate"></div>
    <div class="door-ring"></div><div class="door-lock"><span>2048</span></div>
  </div>`;
const wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration));

export class Doors {
  constructor() {
    this.element = document.createElement("div");
    this.element.className = "doors";
    this.element.setAttribute("aria-hidden", "true");
    this.element.innerHTML = panel("left") + panel("right");
    this.element.hidden = true;
    document.body.append(this.element);
    this.run = 0; // numéro du dernier mouvement demandé
  }

  /** `theme` : « control », ou « steam » pour entrer chez le champion ou en sortir. */
  async close(theme) {
    this.element.classList.toggle("steam", theme === "steam");
    this.run += 1;
    this.element.hidden = false;
    this.element.classList.remove("ready");
    this.element.getBoundingClientRect(); // applique l'état ouvert avant de lancer le mouvement
    this.element.classList.add("closed");
    await wait(MOVE);
  }

  /** Sans effet si les portes sont déjà ouvertes. */
  async open() {
    if (this.element.hidden) return;
    const run = ++this.run;
    await wait(WAIT);
    if (run !== this.run) return;
    this.element.classList.add("ready");
    await wait(WAIT);
    if (run !== this.run) return;
    this.element.classList.remove("closed");
    await wait(MOVE);
    if (run === this.run) this.element.hidden = true;
  }
}
