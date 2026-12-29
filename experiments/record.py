"""Enregistre des parties coup par coup, pour les rejouer dans le site web.

Usage : python experiments/record.py --n-games 20 --workers 4

Les CSV de ``results/`` ne gardent que le score final. Ce script rejoue les mêmes parties à
partir de leur graine et vérifie qu'il retrouve le score du CSV. Il écrit un fichier par partie
dans ``site/data/games``, et la liste de toutes les parties dans ``site/data/index.json``.
Si on relance la commande, les parties déjà enregistrées ne sont pas rejouées.
"""

import argparse
import importlib
import json
import time
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from run import game_from_row, make_agent, read_rows, warm_up

from mc2048.agents import Agent
from mc2048.game import is_terminal, move, new_game, spawn_tile

ROOT = Path(__file__).parents[1]

# Les 8 participants du site : nom du dossier, puis CSV, agent, rollout et N.
PLAYERS = {
    "random": ("e1_budget", "random", "", ""),
    "flat": ("e1_budget", "flat", "uniform", "400"),
    "flat_ucb": ("e1_budget", "flat_ucb", "uniform", "400"),
    "uct_naive": ("e1_budget", "uct_naive", "uniform", "400"),
    "uct_chance": ("e1_budget", "uct_chance", "uniform", "400"),
    "flat_greedy": ("e3_rollout", "flat", "greedy", "400"),
    "uct_chance_greedy": ("e3_rollout", "uct_chance", "greedy", "400"),
    "uct_chance_corner": ("e3_rollout", "uct_chance", "corner", "400"),
}
# Les autres réglages de E1 et E3 : ils complètent les 16 participants du tournoi.
TOURNAMENT_PLAYERS = {
    "flat_corner": ("e3_rollout", "flat", "corner", "400"),
    "flat_40": ("e1_budget", "flat", "uniform", "40"),
    "flat_100": ("e1_budget", "flat", "uniform", "100"),
    "flat_ucb_40": ("e1_budget", "flat_ucb", "uniform", "40"),
    "flat_ucb_100": ("e1_budget", "flat_ucb", "uniform", "100"),
    "uct_naive_40": ("e1_budget", "uct_naive", "uniform", "40"),
    "uct_naive_100": ("e1_budget", "uct_naive", "uniform", "100"),
    "uct_chance_40": ("e1_budget", "uct_chance", "uniform", "40"),
    "uct_chance_100": ("e1_budget", "uct_chance", "uniform", "100"),
}
# L'adversaire intermédiaire de l'onglet Jouer : E2 avec c = 0, donc sans exploration.
OPPONENTS = {"uct_chance_c0": ("e2_exploration", "uct_chance", "uniform", "400")}
ALL_PLAYERS = PLAYERS | TOURNAMENT_PLAYERS | OPPONENTS

# Le mode champion : les meilleures parties de E1 et E3, rangées à part.
CHAMPION = "champion"
N_CHAMPION_GAMES = 3


# --- 1. Observer un agent sans changer ses décisions ---


def watch(agent: Agent) -> dict:
    """Branche un observateur sur ``agent`` et renvoie ses notes.

    Après chaque décision, les notes contiennent, pour chaque coup simulé, le nombre de
    simulations et la somme de leurs points : ``{coup: [simulations, total]}``. Il faut les
    vider avant la décision suivante.
    """
    notes = {}

    if hasattr(agent, "_best_action"):  # les deux UCT : lire la racine de l'arbre
        best_action = agent._best_action

        def read_root(root) -> int:
            for child in root.children:
                notes[child.action] = [child.visits, child.total]
            return best_action(root)

        agent._best_action = read_root
        return notes

    # Flat MC et Flat UCB : noter le résultat de chaque simulation.
    module = importlib.import_module(type(agent).__module__)
    if hasattr(module, "simulate"):  # l'agent aléatoire ne simule rien
        simulate = getattr(module.simulate, "original", module.simulate)

        def simulate_and_note(board, action, rng, rollout, epsilon) -> float:
            points = simulate(board, action, rng, rollout, epsilon)
            note = notes.setdefault(int(action), [0, 0.0])
            note[0] += 1
            note[1] += points
            return points

        simulate_and_note.original = simulate  # pour ne pas empiler les observateurs
        module.simulate = simulate_and_note
    return notes


# --- 2. Rejouer une partie ---


def encode_board(board: np.ndarray) -> str:
    """16 chiffres hexadécimaux, ligne par ligne : 0 pour vide, 1 pour 2, 2 pour 4, 3 pour 8..."""
    return "".join(f"{int(value).bit_length() - 1 if value else 0:x}" for value in board.flat)


def record_game(agent: Agent, seed: int) -> dict:
    """Joue la même partie que ``play_game``, en gardant chaque coup et son analyse.

    Un coup est codé par deux chiffres hexadécimaux : ``32 * action + 2 * case + 1 si la
    nouvelle tuile est un 4``. ``visits`` et ``points`` donnent, pour chaque coup, quatre
    nombres dans l'ordre gauche, droite, haut, bas : les simulations et leur moyenne.
    """
    notes = watch(agent)
    rng = np.random.default_rng(seed)
    board = new_game(rng)
    start = encode_board(board)
    score = 0
    moves, visits, points = [], [], []

    while not is_terminal(board):
        notes.clear()
        action = agent.select_action(board, rng)
        after, reward, _ = move(board, action)
        board = after.copy()
        spawn_tile(board, rng)
        score += reward

        cell = int(np.flatnonzero(board != after)[0])  # la case où la tuile est apparue
        moves.append(f"{32 * action + 2 * cell + (board.flat[cell] == 4):02x}")
        for a in range(4):
            n, total = notes.get(a, (0, 0.0))
            visits.append(n)
            points.append(round(total / n) if n else 0)

    game = {
        "seed": seed,
        "score": int(score),
        "max_tile": int(board.max()),
        "n_moves": len(moves),
        "start": start,
        "moves": "".join(moves),
    }
    if any(visits):
        game |= {"visits": visits, "points": points}
    return game


# --- 3. Vérifier et écrire ---


def find_rows(player: str, results_dir: Path) -> list[dict]:
    """Lignes du CSV d'un participant, dans l'ordre des graines."""
    name, agent, rollout, n_simulations = ALL_PLAYERS[player]
    rows = [
        row
        for row in read_rows(results_dir / f"{name}.csv")
        if row["agent"] == agent
        and row["rollout"] == rollout
        and row["n_simulations"] == n_simulations
        and (player not in OPPONENTS or float(row["c"]) == 0)
    ]
    return sorted(rows, key=lambda row: int(row["seed"]))


def find_champion_rows(results_dir: Path) -> list[dict]:
    """Les meilleures parties de tous les réglages de E1 et E3, de la meilleure à la moins bonne."""
    players = PLAYERS | TOURNAMENT_PLAYERS
    rows = [row for player in players for row in find_rows(player, results_dir)]
    return sorted(rows, key=lambda row: -int(row["score"]))[:N_CHAMPION_GAMES]


def record_and_check(task: tuple[str, dict, Path]) -> tuple[str, int, float]:
    """Enregistre une partie, seulement si elle est identique à celle du CSV."""
    player, row, path = task
    begin = time.perf_counter()
    setting = game_from_row(row)
    game = record_game(make_agent(setting), setting["seed"])
    for name in ["score", "max_tile", "n_moves"]:
        if game[name] != int(row[name]):
            raise ValueError(
                f"{player}, graine {row['seed']} : {name} = {game[name]}, "
                f"mais {row[name]} dans le CSV"
            )
    if player not in PLAYERS:  # l'analyse de ces parties n'est pas montrée : fichier plus léger
        game.pop("visits")
        game.pop("points")
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")  # une partie interrompue ne laisse pas de demi-fichier
    temporary.write_text(json.dumps(game, separators=(",", ":")), encoding="utf-8")
    temporary.replace(path)
    return player, setting["seed"], time.perf_counter() - begin


def pick_examples(games: list[dict], all_scores: list[int]) -> dict[str, int]:
    """Graines d'une partie médiane, d'une bonne et d'une mauvaise, parmi celles du site.

    Le niveau est jugé sur toutes les parties du CSV : on prend la partie la plus proche du
    score qui dépasse 50 %, 90 % ou 10 % des autres.
    """
    scores = sorted(all_scores)
    left = list(games)
    examples = {}
    for name, level in [("median", 0.5), ("good", 0.9), ("bad", 0.1)]:
        if left:
            target = scores[round(level * (len(scores) - 1))]
            best = min(left, key=lambda game: abs(game["score"] - target))
            examples[name] = best["seed"]
            left.remove(best)
    return examples


def write_index(output_dir: Path, results_dir: Path) -> int:
    """Liste les parties enregistrées et, pour les graphiques, tous les scores du CSV."""
    players = {}
    for player, (_, agent, rollout, _) in ALL_PLAYERS.items():
        rows = find_rows(player, results_dir)
        saved = [r for r in rows if (output_dir / "games" / player / f"{r['seed']}.json").exists()]
        games = [
            {name: int(r[name]) for name in ["seed", "score", "max_tile", "n_moves"]}
            for r in saved
        ]
        all_scores = [int(r["score"]) for r in rows]
        players[player] = {
            "agent": agent,
            "rollout": rollout or None,
            "games": games,
            "examples": pick_examples(games, all_scores),
            "all_scores": all_scores,
        }
    champion = [int(row["seed"]) for row in find_champion_rows(results_dir)]
    index = {"format": 1, "players": players, "champion": champion}
    text = json.dumps(index, separators=(",", ":"))
    (output_dir / "index.json").write_text(text, encoding="utf-8")
    return sum(len(p["games"]) for p in players.values())


def main() -> None:
    parser = argparse.ArgumentParser(description="Enregistre des parties pour le site web")
    parser.add_argument("--n-games", type=int, default=20, help="parties par participant")
    parser.add_argument("--workers", type=int, default=1, help="parties jouées en même temps")
    parser.add_argument("--results-dir", type=Path, default=ROOT / "results")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "site" / "data")
    args = parser.parse_args()

    # Graine par graine : si on s'arrête en route, tous les participants ont autant de parties.
    rows = {player: find_rows(player, args.results_dir)[: args.n_games] for player in ALL_PLAYERS}
    tasks = [
        (player, row, args.output_dir / "games" / player / f"{row['seed']}.json")
        for i in range(args.n_games)
        for player in ALL_PLAYERS
        for row in rows[player][i : i + 1]  # vide s'il n'y a plus de partie
    ]
    rows[CHAMPION] = find_champion_rows(args.results_dir)
    tasks += [
        (CHAMPION, row, args.output_dir / "games" / CHAMPION / f"{row['seed']}.json")
        for row in rows[CHAMPION]
    ]
    to_play = [task for task in tasks if not task[2].exists()]
    print(f"{len(to_play)} parties à enregistrer, {len(tasks) - len(to_play)} déjà faites")

    if to_play:
        settings = [game_from_row(player_rows[0]) for player_rows in rows.values()]
        with Pool(args.workers, initializer=warm_up, initargs=(settings,)) as pool:
            done_games = pool.imap_unordered(record_and_check, to_play)
            for done, (player, seed, duration) in enumerate(done_games, start=1):
                print(f"{done}/{len(to_play)}  {player}, graine {seed} : {duration:.0f} s")

    total = write_index(args.output_dir, args.results_dir)
    print(f"{total} parties dans {args.output_dir}")


if __name__ == "__main__":
    main()
