/** Commandes communes au duel et au tournoi. */

export const AGENT_COLORS = ["#58d6d0", "#ff9a7c"]; // agent de gauche, agent de droite

/** Le titre de la page et le choix entre duel et tournoi. */
export function arenaHeader(mode) {
  const link = (key, name) => `<a href="#arene/${key}"${key === mode ? ' aria-current="page"' : ""}>${name}</a>`;
  return `
    <div class="arena-title">
      <h1 data-id="title"></h1>
      <p data-id="subtitle" aria-live="polite"></p>
    </div>
    <nav class="switch" aria-label="Mode de l'arène">${link("duel", "Duel")}${link("tournoi", "Tournoi")}</nav>`;
}

/** Remplit `group` avec un bouton par vitesse [coups par seconde, nom]. */
export function addSpeedButtons(group, speeds, pick) {
  group.append(
    ...speeds.map(([speed, name]) => {
      const button = document.createElement("button");
      button.className = "button";
      button.dataset.speed = speed;
      button.textContent = name;
      button.setAttribute("aria-label", `Vitesse ${name}`);
      button.addEventListener("click", () => pick(speed));
      return button;
    }),
  );
}

export function markSpeed(group, speed) {
  group.querySelectorAll("[data-speed]").forEach((button) => {
    button.setAttribute("aria-pressed", Number(button.dataset.speed) === speed);
  });
}

/** Note l'écran affiché dans l'adresse, sans recharger l'onglet, sauf si le visiteur est déjà parti. */
export function setAddress(address) {
  if (location.hash.startsWith("#arene")) history.replaceState(null, "", address);
}
