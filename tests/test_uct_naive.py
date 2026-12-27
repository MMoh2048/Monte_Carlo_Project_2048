"""Tests de UCT naïf, dans l'ordre où écrire les fonctions."""

import math

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents.uct_naive import Node, UCTNaiveAgent
from mc2048.play import play_game

# Le coup « haut » est impossible ici : il reste 3 coups.
BOARD = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)
BLOCKED = np.array([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], dtype=np.int64)


def make_agent(low=0.0, high=1000.0, n=50, c=1.0):
    agent = UCTNaiveAgent(n, c)
    agent.low, agent.high = low, high
    return agent


def make_child(parent, visits, mean):
    child = Node(BOARD, parent=parent)
    child.visits, child.total = visits, visits * mean
    parent.children.append(child)
    return child


def test_ucb():
    """L'exemple de l'explication : bas est très simulé, droite reprend la main."""
    root = Node(BOARD)
    root.visits = 80
    down = make_child(root, 60, 1400)
    right = make_child(root, 20, 980)
    agent = make_agent(low=200, high=3200)
    assert agent._ucb(down) == pytest.approx(0.4 + math.sqrt(math.log(80) / 60))
    assert agent._ucb(right) == pytest.approx(0.26 + math.sqrt(math.log(80) / 20))
    assert agent._ucb(right) > agent._ucb(down)


def test_ucb_same_low_and_high():
    root = Node(BOARD)
    root.visits = 1
    assert make_agent(low=100, high=100)._ucb(make_child(root, 1, 100)) == 0


def test_backpropagate():
    root = Node(BOARD)
    child = Node(BOARD, parent=root)
    leaf = Node(BOARD, parent=child)
    agent = make_agent(low=math.inf, high=-math.inf)
    agent._backpropagate(leaf, 300)
    agent._backpropagate(child, 500)
    assert [(n.visits, n.total) for n in (root, child, leaf)] == [(2, 800), (2, 800), (1, 300)]
    assert (agent.low, agent.high) == (300, 500)


def test_select():
    root = Node(BOARD)
    agent = make_agent()
    assert agent._select(root) is root  # il reste des coups à essayer

    root.untried = []
    root.visits = 20
    make_child(root, 10, 100)
    best = make_child(root, 10, 900)
    assert agent._select(root) is best


def test_expand():
    board = np.array([[2, 2, 0, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)
    root = Node(board, gain=10)
    root.untried = [game.LEFT]
    child = make_agent()._expand(root, np.random.default_rng(0))
    assert root.untried == []
    assert root.children == [child]
    assert child.parent is root
    assert child.action == game.LEFT
    assert child.gain == 14  # 10 déjà marqués + 4 pour la fusion
    assert np.count_nonzero(child.board) == 2  # la tuile 4 et la nouvelle


def test_expand_terminal():
    node = Node(BLOCKED)
    assert make_agent()._expand(node, np.random.default_rng(0)) is node


@pytest.mark.parametrize("n", [1, 12])
def test_plays_legal_and_reproducible(n):
    agent = UCTNaiveAgent(n, 1.0)
    board = BOARD.copy()
    assert agent.select_action(board, np.random.default_rng(0)) in game.legal_actions(board)
    np.testing.assert_array_equal(board, BOARD)
    assert play_game(agent, 7) == play_game(agent, 7)

@pytest.mark.parametrize(
    ("right_visits", "expected"),
    [
        (30, game.RIGHT),  # le plus visité, malgré la moyenne de gauche
        (20, game.LEFT),  # égalité de visites : la meilleure moyenne
    ],
)
def test_best_action(right_visits, expected):
    root = Node(BOARD)
    make_child(root, right_visits, 2000).action = game.RIGHT
    make_child(root, 20, 3000).action = game.LEFT
    assert make_agent()._best_action(root) == expected
