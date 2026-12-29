"""Tests de l'analyse des mêmes grilles par plusieurs méthodes."""

import importlib
import sys
from pathlib import Path

import numpy as np

from mc2048.agents import AGENTS
from mc2048.game import is_terminal, legal_actions, move

EXPERIMENTS = Path(__file__).parents[1] / "experiments"
sys.path.insert(0, str(EXPERIMENTS))  # experiments/ n'est pas un paquet installé
compare = importlib.import_module("compare")
record = importlib.import_module("record")

SETTING = {
    "agent": "uct_chance",
    "n_simulations": 9,
    "rollout": "uniform",
    "epsilon": None,
    "c": 1.0,
    "time_per_move_ms": None,
}


def test_replay_boards_ends_the_game():
    game = record.record_game(AGENTS["random"](), seed=6)
    boards = compare.replay_boards(game)
    assert len(boards) == game["n_moves"]
    last = int(game["moves"][-2:], 16)
    board, _, _ = move(boards[-1], last >> 5)
    board.flat[(last & 31) >> 1] = 4 if last & 1 else 2
    assert is_terminal(board)


def test_analyze_every_board():
    boards = compare.replay_boards(record.record_game(AGENTS["random"](), seed=6))
    result = compare.analyze(boards, SETTING, seed=6)
    visits = np.array(result["visits"]).reshape(-1, 4)
    assert (visits.sum(axis=1) == 9).all()
    for board, action in zip(boards, result["actions"], strict=True):
        assert int(action) in legal_actions(board)
    assert compare.analyze(boards, SETTING, seed=6) == result  # même graine, même analyse


def test_pick_examples():
    """Les niveaux sont jugés sur toutes les parties, et les trois exemples sont différents."""
    games = [{"seed": seed, "score": score} for seed, score in enumerate([10, 48, 52, 88])]
    examples = record.pick_examples(games, list(range(101)))
    assert examples == {"median": 1, "good": 3, "bad": 0}
