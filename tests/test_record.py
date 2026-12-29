"""Tests de l'enregistrement des parties pour le site web."""

import importlib
import sys
from pathlib import Path

import numpy as np
import pytest

from mc2048.agents import AGENTS
from mc2048.game import is_terminal, move
from mc2048.play import play_game

EXPERIMENTS = Path(__file__).parents[1] / "experiments"
sys.path.insert(0, str(EXPERIMENTS))  # experiments/ n'est pas un paquet installé
record = importlib.import_module("record")

PARAMS = {
    "random": {},
    "flat": {"n_simulations": 9},
    "flat_ucb": {"n_simulations": 9, "c": 1.0},
    "uct_naive": {"n_simulations": 9, "c": 1.0},
    "uct_chance": {"n_simulations": 9, "c": 1.0},
}


def decode_board(text: str) -> np.ndarray:
    values = [2 ** int(digit, 16) if digit != "0" else 0 for digit in text]
    return np.array(values, dtype=np.int64).reshape(4, 4)


@pytest.mark.parametrize("name", AGENTS)
def test_same_game_as_play_game(name):
    """Observer un agent ne change ni ses décisions, ni la partie."""
    expected = play_game(AGENTS[name](**PARAMS[name]), seed=3)
    game = record.record_game(AGENTS[name](**PARAMS[name]), seed=3)
    assert {key: game[key] for key in expected} == expected


@pytest.mark.parametrize("name", AGENTS)
def test_moves_rebuild_the_game(name):
    """La grille de départ et les coups suffisent pour retrouver toute la partie."""
    game = record.record_game(AGENTS[name](**PARAMS[name]), seed=4)
    board, score = decode_board(game["start"]), 0
    for i in range(game["n_moves"]):
        code = int(game["moves"][2 * i : 2 * i + 2], 16)
        board, reward, changed = move(board, code >> 5)
        cell = (code & 31) >> 1
        assert changed and board.flat[cell] == 0
        board.flat[cell] = 4 if code & 1 else 2
        score += reward
    assert is_terminal(board)
    assert (score, board.max()) == (game["score"], game["max_tile"])


@pytest.mark.parametrize("name", [name for name in AGENTS if name != "random"])
def test_all_simulations_are_counted(name):
    game = record.record_game(AGENTS[name](**PARAMS[name]), seed=5)
    visits = np.array(game["visits"]).reshape(-1, 4)
    assert len(visits) == game["n_moves"]
    assert (visits.sum(axis=1) == 9).all()


def test_wrong_score_is_refused(tmp_path):
    """Une partie différente de celle du CSV n'est pas écrite."""
    row = {"seed": "0", "agent": "random", "score": "1", "max_tile": "2", "n_moves": "1"}
    path = tmp_path / "0.json"
    with pytest.raises(ValueError, match="dans le CSV"):
        record.record_and_check(("random", row, path))
    assert not path.exists()


def test_champion_rows_are_the_best_games():
    results = Path(__file__).parents[1] / "results"
    scores = [int(row["score"]) for row in record.find_champion_rows(results)]
    assert len(scores) == record.N_CHAMPION_GAMES
    assert scores == sorted(scores, reverse=True)
    best = max(int(row["score"]) for row in record.find_rows("uct_chance_corner", results))
    assert scores[0] >= best


def test_intermediate_opponent_does_not_explore():
    results = Path(__file__).parents[1] / "results"
    rows = record.find_rows("uct_chance_c0", results)
    assert len(rows) == 100
    assert all(float(row["c"]) == 0 for row in rows)
