"""Tests de l'agent aléatoire, du rollout uniforme et de Flat MC."""

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents import flat
from mc2048.agents.flat import FlatMCAgent
from mc2048.agents.random import RandomAgent
from mc2048.play import play_game
from mc2048.rollouts import simulate, uniform

# Pour tester un nouvel agent, il suffit de l'ajouter à cette liste.
AGENTS = [RandomAgent(), FlatMCAgent(12), FlatMCAgent(1)]

# Le coup « haut » est impossible ici : il reste 3 coups.
BOARD = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)


@pytest.mark.parametrize("agent", AGENTS)
def test_action_is_legal_and_board_unchanged(agent):
    rng = np.random.default_rng(0)
    board = BOARD.copy()
    for _ in range(30):
        assert agent.select_action(board, rng) in game.legal_actions(board)
        np.testing.assert_array_equal(board, BOARD)


@pytest.mark.parametrize("agent", AGENTS)
def test_same_seed_same_game(agent):
    assert play_game(agent, 7) == play_game(agent, 7)


def test_uniform_keeps_board_unchanged():
    board = BOARD.copy()
    assert uniform(board, np.random.default_rng(0)) > 0
    np.testing.assert_array_equal(board, BOARD)


def test_simulate_counts_first_move():
    """Fusionner 512 et 512 rapporte 1024, puis la partie est bloquée ou presque."""
    board = np.array(
        [[512, 512, 8, 16], [4, 8, 16, 32], [8, 16, 32, 64], [16, 32, 64, 128]], dtype=np.int64
    )
    assert simulate(board, game.LEFT, np.random.default_rng(0), "uniform", 0.0) >= 1024


def test_budget_is_shared(monkeypatch):
    """40 simulations pour 3 coups : 14, 13 et 13."""
    simulated = []

    def fake_simulate(board, action, rng, rollout, epsilon):
        simulated.append(action)
        return 0.0

    monkeypatch.setattr(flat, "simulate", fake_simulate)
    FlatMCAgent(40).select_action(BOARD, np.random.default_rng(0))
    assert [simulated.count(a) for a in game.legal_actions(BOARD)] == [14, 13, 13]


def test_flat_mc_beats_random():
    random_scores = [play_game(RandomAgent(), seed)["score"] for seed in range(5)]
    flat_scores = [play_game(FlatMCAgent(40), seed)["score"] for seed in range(5)]
    assert np.mean(flat_scores) > 3 * np.mean(random_scores)
