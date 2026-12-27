"""Régénère toutes les figures du rapport à partir de ``results/``.

Usage : python analysis/make_figures.py

Une figure dont le CSV n'existe pas encore est ignorée, avec un message.
Pour essayer avec un autre dossier de CSV :
python analysis/make_figures.py --results-dir "Claude outputs/essai" --output-dir "Claude outputs"
"""

import argparse
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from stats import bootstrap_mean_ci, wilson_ci

BLUE = "#257de0"
ORANGE = "#f47230"
GREEN = "#00b894"
VIOLET = "#6a4ce2"
GRAY = "#898781"
BLACK = "#0b0b0b"

# Nom affiché, couleur et forme de chaque agent : les mêmes sur toutes les figures.
AGENT_NAMES = {
    "random": "Aléatoire",
    "flat": "Flat MC",
    "flat_ucb": "Flat UCB",
    "uct_naive": "UCT naïf",
    "uct_chance": "UCT avec nœuds de hasard",
}
AGENT_STYLES = {
    "flat": (ORANGE, "s"),
    "flat_ucb": (VIOLET, "D"),
    "uct_naive": (GREEN, "^"),
    "uct_chance": (BLUE, "o"),
}
ROLLOUT_NAMES = {"uniform": "Uniforme", "greedy": "Gloutonne ε", "corner": "Coin"}


# --- 1. Résumés : une ligne par groupe de parties ---


def summarize_scores(results: pd.DataFrame, column: str) -> pd.DataFrame:
    """Une ligne par valeur de ``column`` : n, moyenne, médiane et intervalle bootstrap."""
    rng = np.random.default_rng(0)  # graine fixe : la figure est identique à chaque fois
    rows = []
    for value, games in results.groupby(column):
        scores = games["score"].to_numpy()
        low, high = bootstrap_mean_ci(scores, rng)
        rows.append(
            {
                column: value,
                "n": len(scores),
                "mean": scores.mean(),
                "median": np.median(scores),
                "low": low,
                "high": high,
            }
        )
    return pd.DataFrame(rows)


def summarize_rates(results: pd.DataFrame, column: str, tile: int) -> pd.DataFrame:
    """Une ligne par valeur de ``column`` : part des parties qui atteignent ``tile``."""
    rows = []
    for value, games in results.groupby(column):
        n = len(games)
        successes = int((games["max_tile"] >= tile).sum())
        low, high = wilson_ci(successes, n)
        rows.append({column: value, "n": n, "rate": successes / n, "low": low, "high": high})
    return pd.DataFrame(rows)


# --- 2. Morceaux communs à plusieurs figures ---


def style_axes(ax: plt.Axes, labels: list[str], xlabel: str) -> None:
    """Axe horizontal avec une position par étiquette, et grille discrète."""
    ax.set_xticks(range(len(labels)), labels)
    ax.set_xlim(-0.5, len(labels) - 0.5)
    ax.set_xlabel(xlabel)
    ax.grid(axis="y", color="#e1e0d9", linewidth=0.8)
    ax.set_axisbelow(True)
    ax.spines[["top", "right"]].set_visible(False)


def style_scores(ax: plt.Axes) -> None:
    ax.set_ylabel("Score")
    ax.yaxis.set_major_formatter(lambda y, _: f"{y:,.0f}".replace(",", " "))
    ax.set_ylim(bottom=0)


def style_rates(ax: plt.Axes) -> None:
    ax.set_ylabel("Parties (%), intervalle de Wilson à 95 %")
    ax.set_ylim(-3, 103)


def draw_mean(ax: plt.Axes, x: np.ndarray, summary: pd.DataFrame, **style) -> None:
    """Score moyen et intervalle bootstrap."""
    errors = [summary["mean"] - summary["low"], summary["high"] - summary["mean"]]
    ax.errorbar(x, summary["mean"], yerr=errors, markersize=5, capsize=4, **style)


def draw_rate(ax: plt.Axes, x: np.ndarray, summary: pd.DataFrame, **style) -> None:
    """Taux en pourcentage et intervalle de Wilson."""
    errors = [summary["rate"] - summary["low"], summary["high"] - summary["rate"]]
    errors = 100 * np.clip(errors, 0, None)  # évite un -0,000001 dû aux arrondis
    ax.errorbar(x, 100 * summary["rate"], yerr=errors, markersize=5, capsize=4, **style)


def save(fig: plt.Figure, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
    print(f"Figure : {path}")


# --- 3. Une seule chose varie : c (E2) ou l'agent (E4) ---


def plot_scores(
    results: pd.DataFrame, column: str, labels: dict, xlabel: str, path: Path
) -> None:
    """Chaque partie, la moyenne avec son intervalle, et la médiane."""
    values = [value for value in labels if value in set(results[column])]
    summary = summarize_scores(results, column).set_index(column).loc[values]
    x = np.arange(len(values))

    fig, ax = plt.subplots(figsize=(7, 4.2))
    for i, value in enumerate(values):
        scores = results.loc[results[column] == value, "score"]
        ax.scatter(np.full(len(scores), i - 0.2), scores, s=12, color=GRAY, alpha=0.5, linewidths=0)
    draw_mean(ax, x, summary, fmt="o", color=BLUE)
    ax.scatter(x + 0.2, summary["median"], marker="_", s=120, color=BLACK)

    # Tracés vides : ils servent seulement à écrire la légende
    ax.scatter([], [], s=12, color=GRAY, label="une partie")
    ax.errorbar([], [], yerr=[], fmt="o", color=BLUE, label="moyenne et intervalle à 95 %")
    ax.scatter([], [], marker="_", s=120, color=BLACK, label="médiane")
    ax.legend(frameon=False, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncols=3)

    style_axes(ax, [labels[value] for value in values], xlabel)
    style_scores(ax)
    save(fig, path)


def plot_rates(results: pd.DataFrame, column: str, labels: dict, xlabel: str, path: Path) -> None:
    """Taux d'atteinte de 2048 et de 4096."""
    values = [value for value in labels if value in set(results[column])]
    x = np.arange(len(values))

    fig, ax = plt.subplots(figsize=(7, 4.2))
    # Une couleur par tuile, avec un petit décalage pour que les barres ne se cachent pas
    for tile, color, shift in [(2048, BLUE, -0.1), (4096, ORANGE, 0.1)]:
        summary = summarize_rates(results, column, tile).set_index(column).loc[values]
        draw_rate(ax, x + shift, summary, fmt="o", color=color, label=f"tuile {tile} atteinte")
    ax.legend(frameon=False, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncols=2)

    style_axes(ax, [labels[value] for value in values], xlabel)
    style_rates(ax)
    save(fig, path)


# --- 4. L'agent varie, et aussi N (E1) ou le rollout (E3) ---


def plot_scores_by_agent(
    results: pd.DataFrame, column: str, labels: dict, xlabel: str, path: Path
) -> None:
    """Score moyen de chaque agent, pour chaque valeur de ``column``."""
    fig, ax = plt.subplots(figsize=(7, 4.2))
    draw_agents(ax, results, column, labels, summarize_scores, draw_mean)

    # L'agent aléatoire ne simule rien : une ligne horizontale suffit
    random_scores = results.loc[results["agent"] == "random", "score"]
    if len(random_scores) > 0:
        ax.axhline(random_scores.mean(), color=GRAY, linestyle="--", label=AGENT_NAMES["random"])

    ax.legend(frameon=False, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncols=3)
    style_axes(ax, list(labels.values()), xlabel)
    style_scores(ax)
    save(fig, path)


def plot_rates_by_agent(
    results: pd.DataFrame, column: str, labels: dict, xlabel: str, path: Path
) -> None:
    """Taux d'atteinte de 2048 (à gauche) et de 4096 (à droite) pour chaque agent."""
    fig, axes = plt.subplots(1, 2, figsize=(9, 4.2), sharey=True)
    for ax, tile in zip(axes, [2048, 4096], strict=True):

        def summarize(games: pd.DataFrame, column: str, tile: int = tile) -> pd.DataFrame:
            return summarize_rates(games, column, tile)

        draw_agents(ax, results, column, labels, summarize, draw_rate)
        ax.set_title(f"Tuile {tile} atteinte", fontsize=11)
        style_axes(ax, list(labels.values()), xlabel)
        style_rates(ax)
    axes[1].set_ylabel("")

    handles, names = axes[0].get_legend_handles_labels()
    position = {"loc": "lower center", "bbox_to_anchor": (0.5, 0.95)}
    fig.legend(handles, names, frameon=False, ncols=4, **position)
    save(fig, path)


def draw_agents(ax: plt.Axes, results: pd.DataFrame, column: str, labels: dict, summarize, draw):
    """Trace un agent après l'autre, chacun un peu décalé pour ne pas cacher les autres."""
    agents = [agent for agent in AGENT_STYLES if agent in set(results["agent"])]
    shifts = 0.12 * (np.arange(len(agents)) - (len(agents) - 1) / 2)
    positions = {value: i for i, value in enumerate(labels)}
    # Relier les points a un sens pour N, qui est un nombre, mais pas pour un rollout
    line = "-" if column == "n_simulations" else ""

    for agent, shift in zip(agents, shifts, strict=True):
        summary = summarize(results[results["agent"] == agent], column)
        x = summary[column].map(positions) + shift
        order = np.argsort(x)
        color, marker = AGENT_STYLES[agent]
        style = {"fmt": marker + line, "color": color, "linewidth": 1.5}
        draw(ax, x.iloc[order], summary.iloc[order], label=AGENT_NAMES[agent], **style)


# --- 5. Une fonction par expérience ---


def number_labels(values: pd.Series) -> dict:
    """Étiquette de chaque nombre, dans l'ordre croissant : 0.1 devient « 0,1 »."""
    return {v: f"{v:g}".replace(".", ",") for v in sorted(values.dropna().unique())}


def plot_e1(results: pd.DataFrame, output_dir: Path) -> None:
    labels = number_labels(results["n_simulations"])
    xlabel = "Nombre de simulations par coup (N)"
    plot_scores_by_agent(results, "n_simulations", labels, xlabel, output_dir / "e1_scores.png")
    plot_rates_by_agent(results, "n_simulations", labels, xlabel, output_dir / "e1_taux.png")


def plot_e2(results: pd.DataFrame, output_dir: Path) -> None:
    labels = number_labels(results["c"])
    xlabel = "Constante d'exploration c"
    plot_scores(results, "c", labels, xlabel, output_dir / "e2_scores.png")
    plot_rates(results, "c", labels, xlabel, output_dir / "e2_taux.png")


def plot_e3(results: pd.DataFrame, output_dir: Path) -> None:
    labels = {k: name for k, name in ROLLOUT_NAMES.items() if k in set(results["rollout"])}
    xlabel = "Politique de rollout"
    plot_scores_by_agent(results, "rollout", labels, xlabel, output_dir / "e3_scores.png")
    plot_rates_by_agent(results, "rollout", labels, xlabel, output_dir / "e3_taux.png")


def plot_e4(results: pd.DataFrame, output_dir: Path) -> None:
    labels = AGENT_NAMES | {"uct_chance": "UCT avec\nnœuds de hasard"}
    xlabel = "Agent, à durée par coup égale"
    plot_scores(results, "agent", labels, xlabel, output_dir / "e4_scores.png")
    plot_rates(results, "agent", labels, xlabel, output_dir / "e4_taux.png")


def main() -> None:
    parser = argparse.ArgumentParser(description="Régénère les figures du rapport")
    parser.add_argument("--results-dir", type=Path, default=Path("results"))
    parser.add_argument("--output-dir", type=Path, default=Path("report/figures"))
    args = parser.parse_args()

    # Une ligne par expérience : le CSV à lire et la fonction qui dessine
    experiments = [
        ("e1_budget.csv", plot_e1),
        ("e2_exploration.csv", plot_e2),
        ("e3_rollout.csv", plot_e3),
        ("e4_temps_egal.csv", plot_e4),
    ]
    for file_name, plot in experiments:
        path = args.results_dir / file_name
        if path.exists():
            plot(pd.read_csv(path), args.output_dir)
        else:
            print(f"IGNORÉ  {path} n'existe pas encore")


if __name__ == "__main__":
    main()
