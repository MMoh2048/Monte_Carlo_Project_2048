"""Régénère toutes les figures du rapport à partir de ``results/``.

Usage : python analysis/make_figures.py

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
GRAY = "#898781"
BLACK = "#0b0b0b"


def summarize_scores(results: pd.DataFrame, column: str) -> pd.DataFrame:
    """Une ligne par valeur de ``column`` : n, moyenne, médiane et intervalle bootstrap."""
    rng = np.random.default_rng(0)  # graine fixe : la figure est identique à chaque fois
    rows = []
    for value, games in results.groupby(column):
        # 1. Les scores de ce groupe, en tableau NumPy
        scores = games["score"].to_numpy()

        # 2. Leur intervalle bootstrap
        low, high = bootstrap_mean_ci(scores, rng)

        # 3. La ligne de résumé de ce groupe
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


def plot_e2_scores(results: pd.DataFrame, output_dir: Path) -> None:
    """Figure E2 : score selon la constante d'exploration c."""
    summary = summarize_scores(results, "c")
    x = np.arange(len(summary))  # une position par valeur de c : 0, 1, 2, ...

    fig, ax = plt.subplots(figsize=(7, 4.2))

    # 1. Un petit point gris par partie, un peu à gauche de la position i (déjà écrit)
    for i, c in enumerate(summary["c"]):
        scores = results.loc[results["c"] == c, "score"]
        ax.scatter(np.full(len(scores), i - 0.2), scores, s=12, color=GRAY, alpha=0.5, linewidths=0)

    # 2. La moyenne et son intervalle
    errors = [summary["mean"] - summary["low"], summary["high"] - summary["mean"]]
    ax.errorbar(x, summary["mean"], yerr=errors, fmt="o", color=BLUE, markersize=5, capsize=4)

    # 3. La médiane, un peu à droite
    ax.scatter(x + 0.2, summary["median"], marker="_", s=120, color=BLACK)

    # Légende et axes (déjà écrit)
    ax.scatter([], [], s=12, color=GRAY, label="une partie")
    ax.errorbar([], [], yerr=[], fmt="o", color=BLUE, label="moyenne et intervalle à 95 %")
    ax.scatter([], [], marker="_", s=120, color=BLACK, label="médiane")
    ax.legend(frameon=False, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncols=3)

    ax.set_xticks(x, [f"{c:g}".replace(".", ",") for c in summary["c"]])
    ax.set_xlabel("Constante d'exploration c")
    ax.set_ylabel("Score")
    ax.yaxis.set_major_formatter(lambda y, _: f"{y:,.0f}".replace(",", " "))
    ax.set_ylim(bottom=0)
    ax.grid(axis="y", color="#e1e0d9", linewidth=0.8)
    ax.set_axisbelow(True)
    ax.spines[["top", "right"]].set_visible(False)

    save(fig, output_dir / "e2_scores.png")



def summarize_rates(results: pd.DataFrame, column: str, tile: int) -> pd.DataFrame:
    """Une ligne par valeur de ``column`` : part des parties qui atteignent ``tile``."""
    rows = []
    for value, games in results.groupby(column):
        n = len(games)
        successes = int((games["max_tile"] >= tile).sum())
        low, high = wilson_ci(successes, n)
        rows.append({column: value, "n": n, "rate": successes / n, "low": low, "high": high})
    return pd.DataFrame(rows)


def plot_e2_rates(results: pd.DataFrame, output_dir: Path) -> None:
    """Figure E2 : taux d'atteinte de 2048 et 4096 selon la constante d'exploration c."""
    fig, ax = plt.subplots(figsize=(7, 4.2))

    # Une couleur par tuile, avec un petit décalage pour que les barres ne se cachent pas
    for tile, color, shift in [(2048, BLUE, -0.1), (4096, ORANGE, 0.1)]:
        summary = summarize_rates(results, "c", tile)
        x = np.arange(len(summary))
        errors = [summary["rate"] - summary["low"], summary["high"] - summary["rate"]]
        ax.errorbar(
            x + shift,
            100 * summary["rate"],
            yerr=100 * np.clip(errors, 0, None),  # évite un -0,000001 dû aux arrondis
            fmt="o",
            color=color,
            markersize=5,
            capsize=4,
            label=f"tuile {tile} atteinte",
        )

    ax.legend(frameon=False, loc="lower center", bbox_to_anchor=(0.5, 1.0), ncols=2)
    ax.set_xticks(x, [f"{c:g}".replace(".", ",") for c in summary["c"]])
    ax.set_xlabel("Constante d'exploration c")
    ax.set_ylabel("Parties (%), intervalle de Wilson à 95 %")
    ax.set_ylim(-3, 103)
    ax.grid(axis="y", color="#e1e0d9", linewidth=0.8)
    ax.set_axisbelow(True)
    ax.spines[["top", "right"]].set_visible(False)

    save(fig, output_dir / "e2_taux.png")


def save(fig: plt.Figure, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(path, dpi=200, bbox_inches="tight")
    plt.close(fig)
    print(f"Figure : {path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Régénère les figures du rapport")
    parser.add_argument("--results-dir", type=Path, default=Path("results"))
    parser.add_argument("--output-dir", type=Path, default=Path("report/figures"))
    args = parser.parse_args()

    # Une ligne par figure : le CSV à lire et la fonction qui dessine.
    figures = [
        ("e2_exploration.csv", plot_e2_scores),
        ("e2_exploration.csv", plot_e2_rates),
    ]
    for file_name, plot in figures:
        path = args.results_dir / file_name
        if path.exists():
            plot(pd.read_csv(path), args.output_dir)
        else:
            print(f"IGNORÉ  {path} n'existe pas encore")


if __name__ == "__main__":
    main()
