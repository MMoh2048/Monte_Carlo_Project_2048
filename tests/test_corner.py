"""Tests du rollout coin."""

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents.flat import FlatMCAgent
from mc2048.agents.flat_ucb import FlatUCBAgent
from mc2048.play import play_game
from mc2048.rollouts import corner, corner_action, uniform

BOARD = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)


@pytest.mark.parametrize(
    ("actions", "expected"),
    [
        ([game.LEFT, game.RIGHT, game.UP, game.DOWN], game.DOWN),
        ([game.LEFT, game.RIGHT, game.UP], game.LEFT),
        ([game.RIGHT, game.UP], game.RIGHT),
        ([game.UP], game.UP),
    ],
)
def test_corner_action_follows_the_order(actions, expected):
    """Bas d'abord, puis gauche, droite, et haut en dernier recours."""
    assert corner_action(np.array(actions, dtype=np.int64)) == expected


def test_corner_keeps_board_and_is_reproducible():
    board = BOARD.copy()
    first = corner(board, np.random.default_rng(3), 0.1)
    np.testing.assert_array_equal(board, BOARD)
    assert first == corner(board, np.random.default_rng(3), 0.1)


def test_epsilon_changes_the_policy():
    """ε = 0 joue mieux que le hasard ; ε = 1 revient à jouer au hasard."""

    def mean_score(rollout, *epsilon):
        rng = np.random.default_rng(0)
        return np.mean([rollout(BOARD, rng, *epsilon) for _ in range(1000)])

    random_mean = mean_score(uniform)
    assert mean_score(corner, 0.0) > 1.5 * random_mean
    assert mean_score(corner, 1.0) == pytest.approx(random_mean, rel=0.1)


@pytest.mark.parametrize(
    "agent",
    [
        FlatMCAgent(8, rollout="corner", epsilon=0.1),
        FlatUCBAgent(8, c=0.3, rollout="corner", epsilon=0.1),
    ],
)
def test_flat_agents_use_corner(agent):
    assert play_game(agent, 7) == play_game(agent, 7)
