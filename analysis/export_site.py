"""Calcule les chiffres de l'onglet Résultats du site à partir de ``results/``.

Usage : python analysis/export_site.py

Le résultat est écrit dans ``site/data/results.json``. Les moyennes, les intervalles et les tests
viennent des mêmes fonctions que les figures et que ``report/tests.md``.
"""

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from make_figures import summarize_rates, summarize_scores
from run_tests import compare_e1, compare_e2, compare_e4
from stats import compare_scores, holm

ROOT = Path(__file__).parents[1]


def export_scores(results: pd.DataFrame, column: str) -> list[dict]:
    """Moyenne et intervalle à 95 % pour chaque valeur de ``column``."""
    summary = summarize_scores(results, column)
    for name in ["mean", "low", "high"]:
        summary[name] = summary[name].round().astype(int)
    return summary[[column, "n", "mean", "low", "high"]].to_dict("records")


def export_tests(comparisons: list[tuple]) -> list[dict]:
    """Part des duels gagnés par A et p-valeur ajustée, comme dans ``run_tests.py``."""
    tests = [compare_scores(a, b) for _, a, _, b in comparisons]
    adjusted = holm(np.array([p_value for p_value, _ in tests]))
    return [
        {"a": a, "b": b, "wins": round(effect, 4), "p": round(float(p), 4)}
        for (a, _, b, _), (_, effect), p in zip(comparisons, tests, adjusted, strict=True)
    ]


def export_rates(results: pd.DataFrame) -> dict[str, dict]:
    """Part des parties de chaque agent qui atteignent 2048 et 4096."""
    rates = {}
    for tile in [2048, 4096]:
        for row in summarize_rates(results, "agent", tile).to_dict("records"):
            rates.setdefault(row["agent"], {})[str(tile)] = round(row["rate"], 4)
    return rates


def export_results(results_dir: Path) -> dict:
    """Tous les chiffres des graphiques, expérience par expérience."""
    e1 = pd.read_csv(results_dir / "e1_budget.csv")
    e2 = pd.read_csv(results_dir / "e2_exploration.csv")
    e3 = pd.read_csv(results_dir / "e3_rollout.csv")
    e4 = pd.read_csv(results_dir / "e4_temps_egal.csv")
    e1 = e1[e1["agent"] != "random"]
    return {
        "e1": {
            "scores": {a: export_scores(g, "n_simulations") for a, g in e1.groupby("agent")},
            "rates": export_rates(e1[e1["n_simulations"] == 400]),
            "tests": export_tests(compare_e1(e1)),
        },
        "e2": {"scores": export_scores(e2, "c"), "tests": export_tests(compare_e2(e2))},
        "e3": {"scores": {a: export_scores(g, "rollout") for a, g in e3.groupby("agent")}},
        "e4": {
            "scores": export_scores(e4, "agent"),
            "rollouts": e4.groupby("agent")["rollout"].first().to_dict(),
            "tests": export_tests(compare_e4(e4)),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Prépare les chiffres de l'onglet Résultats")
    parser.add_argument("--results-dir", type=Path, default=ROOT / "results")
    parser.add_argument("--output", type=Path, default=ROOT / "site" / "data" / "results.json")
    args = parser.parse_args()

    text = json.dumps(export_results(args.results_dir), separators=(",", ":"), allow_nan=False)
    args.output.write_text(text, encoding="utf-8")
    print(f"Écrit dans {args.output}")


if __name__ == "__main__":
    main()
