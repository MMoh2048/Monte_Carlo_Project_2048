"""Lanceur d'expériences.

Usage : python experiments/run.py experiments/configs/e1_budget.toml

À FAIRE (semaine 2) : jouer les parties et écrire ``results/<name>.csv``.
"""

import argparse
import tomllib
from pathlib import Path

# Une ligne de CSV par partie : tout ce qu'il faut pour la rejouer.
RESULT_FIELDS = [
    "seed",
    "agent",
    "n_simulations",
    "rollout",
    "epsilon",
    "c",
    "score",
    "max_tile",
    "n_moves",
    "time_s",
    "commit",
]


def load_config(path: Path) -> dict:
    with open(path, "rb") as f:
        return tomllib.load(f)


def run_experiment(config: dict, output_dir: Path) -> Path:
    """Joue toutes les configurations et renvoie le chemin du CSV produit."""
    raise NotImplementedError("Lanceur à écrire en semaine 2")


def main() -> None:
    parser = argparse.ArgumentParser(description="Lance une expérience")
    parser.add_argument("config", type=Path)
    parser.add_argument("--output-dir", type=Path, default=Path("results"))
    args = parser.parse_args()
    run_experiment(load_config(args.config), args.output_dir)


if __name__ == "__main__":
    main()
