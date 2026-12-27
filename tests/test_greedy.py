"""Tests du rollout glouton."""

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents.flat import FlatMCAgent
from mc2048.agents.flat_ucb import FlatUCBAgent
from mc2048.play import play_game
from mc2048.rollouts import greedy, greedy_action, uniform

# Gauche et droite fusionnent les 8 (16 points) ; haut et bas fusionnent les 2 (4 points).
BOARD = np.array([[2, 8, 8, 4], [2, 0, 0, 0], [0] * 4, [0] * 4], dtype=np.int64)
# Aucune fusion possible : tous les coups légaux rapportent 0.
NO_MERGE = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)


def choices(board, n=300):
    rng = np.random.default_rng(0)
    actions = game.legal_actions(board)
    return [greedy_action(board, actions, rng) for _ in range(n)]


def test_greedy_action_takes_the_best_merge():
    assert set(choices(BOARD)) == {game.LEFT, game.RIGHT}


def test_greedy_action_draws_ties_at_random():
    """Trois coups à égalité : chacun est choisi environ une fois sur trois."""
    picked = choices(NO_MERGE)
    for action in game.legal_actions(NO_MERGE):
        assert picked.count(action) == pytest.approx(100, abs=40)


def test_greedy_keeps_board_and_is_reproducible():
    board = BOARD.copy()
    first = greedy(board, np.random.default_rng(3), 0.1)
    np.testing.assert_array_equal(board, BOARD)
    assert first == greedy(board, np.random.default_rng(3), 0.1)


def test_epsilon_changes_the_policy():
    """ε = 0 joue mieux que le hasard ; ε = 1 revient à jouer au hasard."""

    def mean_score(rollout, *epsilon):
        rng = np.random.default_rng(0)
        return np.mean([rollout(NO_MERGE, rng, *epsilon) for _ in range(1000)])

    random_mean = mean_score(uniform)
    assert mean_score(greedy, 0.0) > 1.5 * random_mean
    assert mean_score(greedy, 1.0) == pytest.approx(random_mean, rel=0.1)


@pytest.mark.parametrize(
    "agent",
    [
        FlatMCAgent(8, rollout="greedy", epsilon=0.1),
        FlatUCBAgent(8, c=0.3, rollout="greedy", epsilon=0.1),
    ],
)
def test_flat_agents_use_greedy(agent):
    assert play_game(agent, 7) == play_game(agent, 7)
