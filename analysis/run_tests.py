"""Tests statistiques de chaque expérience : Mann-Whitney, correction de Holm, taille d'effet.

Usage : python analysis/run_tests.py

Le tableau est affiché et écrit dans ``report/tests.md``. Une expérience dont le CSV n'existe
pas encore est ignorée, avec un message.
"""

from itertools import combinations
from pathlib import Path

import numpy as np
import pandas as pd
from stats import compare_scores, holm

RESULTS_DIR = Path("results")
OUTPUT = Path("report/tests.md")

# Les trois comparaisons d'agents, utilisées pour E1 et pour E4.
AGENT_PAIRS = [
    ("uct_chance", "flat"),  # l'arbre est-il utile ?
    ("uct_chance", "uct_naive"),  # faut-il modéliser le hasard ?
    ("flat_ucb", "flat"),  # UCB est-il utile ?
]


def scores(results: pd.DataFrame, **values) -> np.ndarray:
    """Scores des parties qui ont ces valeurs, par exemple ``agent="flat", rollout="corner"``."""
    for column, value in values.items():
        results = results[results[column] == value]
    return results["score"].to_numpy()


# --- Une fonction par expérience : la liste des comparaisons (nom de A, scores de A, B, ...) ---


def compare_e1(results: pd.DataFrame) -> list[tuple]:
    """Trois paires d'agents, à N = 400."""
    results = results[results["n_simulations"] == 400]
    return [(a, scores(results, agent=a), b, scores(results, agent=b)) for a, b in AGENT_PAIRS]


def compare_e2(results: pd.DataFrame) -> list[tuple]:
    """Toutes les paires de valeurs de c."""
    rows = []
    for a, b in combinations(sorted(results["c"].unique()), 2):
        name_a = f"c = {a:g}".replace(".", ",")
        name_b = f"c = {b:g}".replace(".", ",")
        rows.append((name_a, scores(results, c=a), name_b, scores(results, c=b)))
    return rows


def compare_e3(results: pd.DataFrame) -> list[tuple]:
    """Toutes les paires de rollouts, pour chaque agent."""
    rows = []
    for agent in ["flat", "uct_chance"]:
        for a, b in combinations(["corner", "greedy", "uniform"], 2):
            scores_a = scores(results, agent=agent, rollout=a)
            scores_b = scores(results, agent=agent, rollout=b)
            rows.append((f"{agent}, {a}", scores_a, f"{agent}, {b}", scores_b))
    return rows


def compare_e4(results: pd.DataFrame) -> list[tuple]:
    """Les trois mêmes paires d'agents qu'en E1, à durée par coup égale."""
    return [(a, scores(results, agent=a), b, scores(results, agent=b)) for a, b in AGENT_PAIRS]


# --- Calcul et mise en forme ---


def make_table(title: str, comparisons: list[tuple]) -> str:
    """Tableau Markdown. Holm est appliqué une fois, sur toutes les p-valeurs de l'expérience."""
    tests = [compare_scores(a, b) for _, a, _, b in comparisons]
    adjusted = holm(np.array([p_value for p_value, _ in tests]))

    lines = [
        f"## {title}",
        "",
        "| A | B | Moyenne de A | Moyenne de B | Duels gagnés par A | p ajustée | Conclusion |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for (name_a, a, name_b, b), (_, effect), p in zip(comparisons, tests, adjusted, strict=True):
        if p >= 0.05:
            conclusion = "pas de différence détectée"
        elif effect > 0.5:
            conclusion = "A meilleur"
        else:
            conclusion = "B meilleur"
        p_text = "< 0,001" if p < 0.001 else f"{p:.3f}".replace(".", ",")
        mean_a = f"{a.mean():,.0f}".replace(",", " ")
        mean_b = f"{b.mean():,.0f}".replace(",", " ")
        cells = [name_a, name_b, mean_a, mean_b, f"{100 * effect:.0f} %", p_text, conclusion]
        lines.append("| " + " | ".join(cells) + " |")
    return "\n".join(lines) + "\n"


def main() -> None:
    experiments = [
        ("E1. Agents, à N = 400", "e1_budget.csv", compare_e1),
        ("E2. Constante d'exploration c", "e2_exploration.csv", compare_e2),
        ("E3. Politique de rollout", "e3_rollout.csv", compare_e3),
        ("E4. Agents, à durée par coup égale", "e4_temps_egal.csv", compare_e4),
    ]
    tables = []
    for title, file_name, compare in experiments:
        path = RESULTS_DIR / file_name
        if path.exists():
            tables.append(make_table(title, compare(pd.read_csv(path))))
        else:
            print(f"IGNORÉ  {path} n'existe pas encore")

    text = "# Tests statistiques\n\n" + "\n".join(tables)
    print(text)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(text, encoding="utf-8")
    print(f"Écrit dans {OUTPUT}")


if __name__ == "__main__":
    main()