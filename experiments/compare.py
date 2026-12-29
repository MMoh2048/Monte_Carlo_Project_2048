"""Fait analyser les mêmes grilles par les cinq méthodes, pour l'onglet Comprendre du site.

Usage : python experiments/compare.py --workers 4

À lancer après ``record.py``. Pour chaque participant, le site met en avant trois parties : une
médiane, une bonne et une mauvaise. À chaque coup de ces parties, les cinq méthodes disent ce
qu'elles joueraient, avec N = 400 et le rollout uniforme. Un fichier par partie est écrit dans
``site/data/compare``. Les parties déjà analysées ne sont pas refaites.
"""

import argparse
import json
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from record import PLAYERS, ROOT, find_rows, watch, write_index
from run import game_from_row, make_agent, warm_up

from mc2048.game import move

METHODS = ["random", "flat", "flat_ucb", "uct_naive", "uct_chance"]  # tous en uniforme


def replay_boards(game: dict) -> list[np.ndarray]:
    """Les grilles d'une partie enregistrée, une par coup, avant chaque décision."""
    exponents = np.array([int(digit, 16) for digit in game["start"]])
    board = np.where(exponents > 0, 2**exponents, 0).reshape(4, 4).astype(np.int64)
    boards = []
    for i in range(game["n_moves"]):
        boards.append(board)
        code = int(game["moves"][2 * i : 2 * i + 2], 16)
        board, _, _ = move(board, code >> 5)
        board.flat[(code & 31) >> 1] = 4 if code & 1 else 2
    return boards


def analyze(boards: list[np.ndarray], setting: dict, seed: int) -> dict:
    """Ce que ferait un agent sur chaque grille : son coup, ses simulations et leur moyenne.

    ``visits`` et ``points`` ont le même format que dans ``record.py``.
    """
    agent = make_agent(setting)
    notes = watch(agent)
    actions, visits, points = [], [], []
    for i, board in enumerate(boards):
        notes.clear()
        # Une graine par grille : le résultat ne dépend pas des grilles précédentes.
        rng = np.random.default_rng([seed, i])
        actions.append(str(agent.select_action(board, rng)))
        for a in range(4):
            n, total = notes.get(a, (0, 0.0))
            visits.append(n)
            points.append(round(total / n) if n else 0)
    result = {"actions": "".join(actions)}
    if any(visits):
        result |= {"visits": visits, "points": points}
    return result


def compare_game(task: tuple[str, int, Path, dict]) -> tuple[str, int, float]:
    """Analyse une partie avec les cinq méthodes et écrit le résultat."""
    player, seed, data_dir, settings = task
    begin = time.perf_counter()
    source = data_dir / "games" / player / f"{seed}.json"
    boards = replay_boards(json.loads(source.read_text(encoding="utf-8")))
    result = {name: analyze(boards, setting, seed) for name, setting in settings.items()}

    path = data_dir / "compare" / player / f"{seed}.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    temporary.write_text(json.dumps(result, separators=(",", ":")), encoding="utf-8")
    temporary.replace(path)
    return player, seed, time.perf_counter() - begin


def main() -> None:
    parser = argparse.ArgumentParser(description="Compare les méthodes sur les mêmes grilles")
    parser.add_argument("--workers", type=int, default=1, help="parties analysées en même temps")
    parser.add_argument("--results-dir", type=Path, default=ROOT / "results")
    parser.add_argument("--data-dir", type=Path, default=ROOT / "site" / "data")
    parser.add_argument("--players", nargs="+", choices=PLAYERS, default=list(PLAYERS))
    args = parser.parse_args()

    # Les réglages viennent du CSV de E1 : exactement ceux des expériences.
    settings = {name: game_from_row(find_rows(name, args.results_dir)[0]) for name in METHODS}

    if write_index(args.data_dir, args.results_dir) == 0:
        raise SystemExit("Aucune partie enregistrée : lancer d'abord experiments/record.py")
    index = json.loads((args.data_dir / "index.json").read_text(encoding="utf-8"))
    tasks = [
        (player, seed, args.data_dir, settings)
        for player in args.players
        for seed in index["players"][player]["examples"].values()
    ]
    to_do = [t for t in tasks if not (args.data_dir / "compare" / t[0] / f"{t[1]}.json").exists()]
    print(f"{len(to_do)} parties à analyser, {len(tasks) - len(to_do)} déjà faites")
    if not to_do:
        return

    with Pool(args.workers, initializer=warm_up, initargs=(list(settings.values()),)) as pool:
        for done, (player, seed, duration) in enumerate(
            pool.imap_unordered(compare_game, to_do), start=1
        ):
            print(f"{done}/{len(to_do)}  {player}, graine {seed} : {duration:.0f} s")


if __name__ == "__main__":
    main()
