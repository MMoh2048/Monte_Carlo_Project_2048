"""Règles de 2048, telles que fixées dans la fiche de projet.

Ces tests sont écrits avant le simulateur. Tant que ``game.py`` lève
``NotImplementedError``, ils comptent comme échecs attendus (xfail). Dès qu'une
fonction est écrite, ``strict=True`` les fait échouer jusqu'au retrait de
``pytestmark`` : à supprimer dans la pull request du simulateur.
"""

import numpy as np
import pytest

from mc2048 import game

pytestmark = pytest.mark.xfail(
    raises=NotImplementedError, strict=True, reason="simulateur pas encore écrit"
)

# Damier sans fusion possible : partie terminée.
BLOCKED = np.array([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], dtype=np.int64)


def board_with_row(row):
    board = np.zeros((4, 4), dtype=np.int64)
    board[0] = row
    return board


@pytest.mark.parametrize(
    ("row", "expected", "reward"),
    [
        ([2, 2, 2, 2], [4, 4, 0, 0], 8),
        ([4, 2, 2, 0], [4, 4, 0, 0], 4),  # pas de double fusion
        ([2, 2, 2, 0], [4, 2, 0, 0], 4),  # fusion du côté du mouvement d'abord
        ([2, 0, 0, 2], [4, 0, 0, 0], 4),
        ([0, 0, 2, 4], [2, 4, 0, 0], 0),
    ],
)
def test_move_left(row, expected, reward):
    board = board_with_row(row)
    before = board.copy()
    after, got_reward, changed = game.move(board, game.LEFT)
    np.testing.assert_array_equal(after, board_with_row(expected))
    assert got_reward == reward
    assert changed
    np.testing.assert_array_equal(board, before)


def test_directions_are_consistent():
    board = np.array([[2, 2, 2, 0], [0, 4, 0, 4], [8, 0, 0, 0], [2, 4, 8, 16]], dtype=np.int64)
    left, reward, _ = game.move(board, game.LEFT)
    right, reward_right, _ = game.move(board[:, ::-1].copy(), game.RIGHT)
    up, reward_up, _ = game.move(board.T.copy(), game.UP)
    down, reward_down, _ = game.move(board.T[::-1].copy(), game.DOWN)
    np.testing.assert_array_equal(right, left[:, ::-1])
    np.testing.assert_array_equal(up, left.T)
    np.testing.assert_array_equal(down, left.T[::-1])
    assert reward == reward_right == reward_up == reward_down


def test_move_without_effect_is_illegal():
    board = board_with_row([2, 4, 0, 0])
    after, reward, changed = game.move(board, game.LEFT)
    np.testing.assert_array_equal(after, board)
    assert reward == 0
    assert not changed
    assert list(game.legal_actions(board)) == [game.RIGHT, game.DOWN]


def test_terminal():
    assert game.is_terminal(BLOCKED)
    mergeable = BLOCKED.copy()
    mergeable[0, 0] = 4
    assert not game.is_terminal(mergeable)


def test_reaching_2048_does_not_end_the_game():
    assert not game.is_terminal(board_with_row([2048, 0, 0, 0]))


def test_spawn_probabilities():
    rng = np.random.default_rng(0)
    n = 20_000
    total = np.zeros((4, 4), dtype=np.int64)
    fours = 0
    for _ in range(n):
        board = np.zeros((4, 4), dtype=np.int64)
        game.spawn_tile(board, rng)
        assert np.count_nonzero(board) == 1
        assert board.max() in (2, 4)
        total += board > 0
        fours += board.max() == 4
    # Écarts tolérés : environ 5 écarts-types.
    assert abs(fours / n - 0.1) < 0.011
    assert np.abs(total / n - 1 / 16).max() < 0.009


def test_new_game_is_reproducible():
    a = game.new_game(np.random.default_rng(42))
    b = game.new_game(np.random.default_rng(42))
    np.testing.assert_array_equal(a, b)
    assert np.count_nonzero(a) == 2
