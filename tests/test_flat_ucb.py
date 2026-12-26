"""Tests de Flat UCB."""

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents import flat_ucb
from mc2048.agents.flat_ucb import FlatUCBAgent, choose_ucb, normalize
from mc2048.play import play_game

# Le coup « haut » est impossible ici : il reste gauche, droite et bas.
BOARD = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)


def test_normalize():
    assert normalize(1000, 1000, 5000) == 0
    assert normalize(3000, 1000, 5000) == 0.5
    assert normalize(5000, 1000, 5000) == 1
    assert normalize(3000, 3000, 3000) == 0


@pytest.mark.parametrize(("c", "expected"), [(0.5, 1), (0.0, 0)])
def test_choose_ucb_course_example(c, expected):
    """Gauche, bas, droite : bas gagne avec c = 0,5 ; gauche gagne sans bonus."""
    counts = [15, 10, 5]
    totals = [15 * 0.64, 10 * 0.60, 5 * 0.30]
    assert choose_ucb(counts, totals, 0.0, 1.0, c) == expected


def test_untried_action_comes_first():
    assert choose_ucb([3, 0, 2], [9.0, 0.0, 4.0], 1.0, 5.0, c=0.0) == 1


def test_budget_goes_to_the_best_action(monkeypatch):
    """Tout le budget est dépensé, surtout sur le meilleur coup (ici : bas)."""
    simulated = []

    def fake_simulate(board, action, rng, rollout, epsilon):
        simulated.append(int(action))
        return {game.LEFT: 1000.0, game.RIGHT: 1500.0, game.DOWN: 3000.0}[action]

    monkeypatch.setattr(flat_ucb, "simulate", fake_simulate)
    agent = FlatUCBAgent(40, c=0.3)
    assert agent.select_action(BOARD, np.random.default_rng(0)) == game.DOWN
    assert len(simulated) == 40
    assert simulated.count(game.DOWN) > 20
    assert set(simulated) == {game.LEFT, game.RIGHT, game.DOWN}


@pytest.mark.parametrize(
    ("choices", "expected"),
    [
        ([0, 1, 1, 1, 2], game.RIGHT),  # le plus visité, malgré la moyenne de gauche
        ([0, 0, 1, 1, 2], game.LEFT),  # égalité de visites : la meilleure moyenne
    ],
)
def test_final_action_is_the_most_visited(monkeypatch, choices, expected):
    """Gauche a la meilleure moyenne. On impose ici la répartition des simulations."""
    points = {game.LEFT: 3000.0, game.RIGHT: 2000.0, game.DOWN: 1000.0}
    planned = iter(choices)
    monkeypatch.setattr(flat_ucb, "choose_ucb", lambda *args: next(planned))
    monkeypatch.setattr(flat_ucb, "simulate", lambda board, action, *args: points[action])
    agent = FlatUCBAgent(len(choices), c=0.3)
    assert agent.select_action(BOARD, np.random.default_rng(0)) == expected


@pytest.mark.parametrize("n_simulations", [1, 12])
def test_action_is_legal_and_game_is_reproducible(n_simulations):
    agent = FlatUCBAgent(n_simulations, c=0.3)
    board = BOARD.copy()
    assert agent.select_action(board, np.random.default_rng(0)) in game.legal_actions(board)
    np.testing.assert_array_equal(board, BOARD)
    assert play_game(agent, 7) == play_game(agent, 7)
