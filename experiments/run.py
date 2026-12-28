"""Lanceur d'expériences : joue les parties d'une configuration et les écrit en CSV.

Usage : python experiments/run.py experiments/configs/e1_budget.toml --workers 4

Chaque partie est écrite dès qu'elle est finie. Si on relance la même commande, les
parties déjà présentes dans le CSV ne sont pas rejouées.
"""

import argparse
import csv
import subprocess
import time
import tomllib
from functools import partial
from multiprocessing import Pool
from pathlib import Path

import numpy as np

from mc2048.agents import AGENTS, Agent
from mc2048.agents.base import MonteCarloAgent, UCBAgent
from mc2048.play import play_game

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

# À temps égal (E4), une colonne de plus. Les CSV de E1 à E3 gardent leur format.
TIMED_RESULT_FIELDS = [*RESULT_FIELDS, "time_per_move_ms"]

# Les colonnes qui décrivent une partie avant de la jouer.
GAME_FIELDS = ["seed", "agent", "n_simulations", "rollout", "epsilon", "c", "time_per_move_ms"]


def load_config(path: Path) -> dict:
    with open(path, "rb") as f:
        return tomllib.load(f)


# --- 1. De la configuration aux réglages ---


def list_settings(config: dict) -> list[dict]:
    """Toutes les combinaisons à jouer. ``None`` = valeur absente de la configuration."""
    settings = []
    for agent in config["agents"]:
        # L'agent aléatoire ne simule rien : il n'a aucun paramètre.
        if not issubclass(AGENTS[agent], MonteCarloAgent):
            settings.append(
                {
                    "agent": agent,
                    "n_simulations": None,
                    "rollout": None,
                    "epsilon": None,
                    "c": None,
                    "time_per_move_ms": None,
                }
            )
            continue

        c_values = [None]
        if issubclass(AGENTS[agent], UCBAgent):
            c_values = config.get("c", [None])

        # E4 : chaque agent peut avoir son propre rollout.
        rollouts = config.get("rollouts", [None])
        if agent in config.get("rollout_by_agent", {}):
            rollouts = [config["rollout_by_agent"][agent]]

        for n_simulations in config.get("n_simulations", [None]):
            for rollout in rollouts:
                # Le rollout uniforme n'utilise pas epsilon.
                epsilon = None if rollout == "uniform" else config.get("epsilon")
                for c in c_values:
                    settings.append(
                        {
                            "agent": agent,
                            "n_simulations": n_simulations,
                            "rollout": rollout,
                            "epsilon": epsilon,
                            "c": c,
                            "time_per_move_ms": config.get("time_per_move_ms"),
                        }
                    )
    return settings


def make_agent(setting: dict) -> Agent:
    """Crée l'agent décrit par un réglage."""
    agent_class = AGENTS[setting["agent"]]
    if not issubclass(agent_class, MonteCarloAgent):
        return agent_class()

    params = {name: setting[name] for name in ["n_simulations", "rollout", "time_per_move_ms"]}
    if setting["epsilon"] is not None:
        params["epsilon"] = setting["epsilon"]
    if issubclass(agent_class, UCBAgent):
        params["c"] = setting["c"]
    return agent_class(**params)


def find_problem(setting: dict) -> str | None:
    """Dit pourquoi un réglage ne peut pas être joué, ou ``None`` si tout va bien."""
    agent_class = AGENTS[setting["agent"]]
    needed = []
    if issubclass(agent_class, MonteCarloAgent):
        if setting["time_per_move_ms"] is None:
            needed = ["n_simulations", "rollout"]
        elif setting["n_simulations"] is None:
            needed = ["rollout"]
        else:
            return "n_simulations ou time_per_move_ms, pas les deux"
        if setting["rollout"] != "uniform":
            needed.append("epsilon")
    if issubclass(agent_class, UCBAgent):
        needed.append("c")
    for name in needed:
        if setting[name] is None:
            return f"{name} à fixer dans la configuration"

    try:
        try_one_move(setting)
    except NotImplementedError:
        return "agent ou rollout pas encore codé"
    return None


def try_one_move(setting: dict) -> None:
    """Joue un seul coup, avec le plus petit budget possible."""
    if setting["n_simulations"] is not None:
        setting = setting | {"n_simulations": 1}  # copie du réglage, avec N = 1
    if setting["time_per_move_ms"] is not None:
        setting = setting | {"time_per_move_ms": 1}  # le plus court possible
    board = np.array([[2, 2, 0, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)
    make_agent(setting).select_action(board, np.random.default_rng(0))


# --- 2. Jouer une partie ---


def play_one(game: dict, commit: str) -> dict:
    """Joue une partie et renvoie sa ligne de CSV."""
    agent = make_agent(game)
    start = time.perf_counter()
    result = play_game(agent, game["seed"])
    duration = time.perf_counter() - start
    return game | result | {"time_s": round(duration, 4), "commit": commit}


def warm_up(settings: list[dict]) -> None:
    """Fait compiler Numba avant la première partie, pour ne pas fausser ``time_s``."""
    play_game(AGENTS["random"](), seed=0)
    for setting in settings:
        try_one_move(setting)


def current_commit() -> str:
    """Identifiant du commit, suivi de ``-modifie`` si le code a changé depuis."""

    def git(*args: str) -> str:
        folder = Path(__file__).parent
        command = ["git", *args]
        done = subprocess.run(command, cwd=folder, capture_output=True, text=True, check=True)
        return done.stdout.strip()

    try:
        commit = git("rev-parse", "--short", "HEAD")
        changes = git("status", "--porcelain", "--", "../src", ".")
    except (OSError, subprocess.CalledProcessError):
        return "inconnu"  # Git absent, ou dossier hors d'un dépôt
    return commit + "-modifie" if changes else commit


# --- 3. Lire et écrire le CSV ---


def game_key(row: dict) -> tuple:
    """Identifie une partie. Dans un CSV tout est du texte, et ``None`` devient vide."""
    # get : time_per_move_ms n'est une colonne que dans le CSV de E4
    return tuple("" if row.get(name) is None else str(row[name]) for name in GAME_FIELDS)


def read_rows(path: Path) -> list[dict]:
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


def game_from_row(row: dict) -> dict:
    """Retrouve la partie décrite par une ligne du CSV, pour la rejouer avec ``play_one``.

    À temps égal, la partie rejouée peut différer : le nombre de simulations dépend de la
    vitesse de la machine à cet instant.
    """
    types = {
        "n_simulations": int,
        "rollout": str,
        "epsilon": float,
        "c": float,
        "time_per_move_ms": float,
    }
    game = {"seed": int(row["seed"]), "agent": row["agent"]}
    for name, to_type in types.items():
        game[name] = to_type(row[name]) if row.get(name) else None
    return game


# --- 4. Toute l'expérience ---


def run_experiment(config: dict, output_dir: Path, workers: int = 1) -> Path:
    """Joue toutes les configurations et renvoie le chemin du CSV produit."""
    settings = []
    for setting in list_settings(config):
        problem = find_problem(setting)
        if problem is None:
            settings.append(setting)
        else:
            details = ", ".join(f"{k}={v}" for k, v in setting.items() if v is not None)
            print(f"IGNORÉ  {details} : {problem}")
    if not settings:
        raise SystemExit("Aucune partie à jouer avec cette configuration.")

    output_dir.mkdir(parents=True, exist_ok=True)
    path = output_dir / f"{config['name']}.csv"
    already_played = {game_key(row) for row in read_rows(path)}

    # Tous les réglages jouent les mêmes graines.
    seeds = range(config["first_seed"], config["first_seed"] + config["n_games"])
    games = [{"seed": seed} | setting for setting in settings for seed in seeds]
    to_play = [game for game in games if game_key(game) not in already_played]
    print(f"{len(to_play)} parties à jouer, {len(games) - len(to_play)} déjà dans {path}")
    if not to_play:
        return path

    is_new_file = not path.exists() or path.stat().st_size == 0
    play = partial(play_one, commit=current_commit())  # play_one avec commit déjà rempli
    with (
        open(path, "a", newline="", encoding="utf-8") as f,
        Pool(workers, initializer=warm_up, initargs=(settings,)) as pool,
    ):
        fields = TIMED_RESULT_FIELDS if "time_per_move_ms" in config else RESULT_FIELDS
        writer = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore")
        if is_new_file:
            writer.writeheader()
        # imap distribue les parties aux processus et rend les résultats dans l'ordre.
        for done, row in enumerate(pool.imap(play, to_play), start=1):
            writer.writerow(row)
            f.flush()  # écrit tout de suite sur le disque
            if done % 10 == 0 or done == len(to_play):
                print(f"{done}/{len(to_play)} parties")
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description="Lance une expérience")
    parser.add_argument("config", type=Path)
    parser.add_argument("--output-dir", type=Path, default=Path("results"))
    parser.add_argument("--workers", type=int, default=1, help="parties jouées en même temps")
    parser.add_argument("--n-games", type=int, help="remplace n_games, pour un essai rapide")
    args = parser.parse_args()

    config = load_config(args.config)
    if args.n_games is not None:
        config["n_games"] = args.n_games
    path = run_experiment(config, args.output_dir, args.workers)
    print(f"Résultats : {path}")


if __name__ == "__main__":
    main()
