"""Tests de UCT avec nœuds de hasard, dans l'ordre où écrire les fonctions."""

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents.uct_chance import ChanceNode, UCTChanceAgent
from mc2048.agents.uct_naive import Node
from mc2048.play import play_game

# Le coup « haut » est impossible ici : il reste 3 coups.
BOARD = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)
BLOCKED = np.array([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], dtype=np.int64)
# Une seule case vide : deux grilles possibles, selon que la tuile vaut 2 ou 4.
ONE_EMPTY = np.array([[0, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]], dtype=np.int64)


def make_agent(n=50, c=1.0):
    agent = UCTChanceAgent(n, c)
    agent.low, agent.high = 0.0, 1000.0
    return agent


def test_try_action():
    board = np.array([[2, 2, 0, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)
    root = Node(board, gain=10)
    root.untried = [game.LEFT]
    chance = make_agent()._try_action(root, np.random.default_rng(0))
    assert isinstance(chance, ChanceNode)
    assert root.untried == []
    assert root.children == [chance]
    assert (chance.parent, chance.action) == (root, game.LEFT)
    assert chance.gain == 14  # 10 déjà marqués + 4 pour la fusion
    assert np.count_nonzero(chance.board) == 1  # pas encore de nouvelle tuile


def test_draw_tile():
    chance = ChanceNode(ONE_EMPTY.copy(), 14, Node(BOARD), game.LEFT)
    agent, rng = make_agent(), np.random.default_rng(0)

    first, is_new = agent._draw_tile(chance, rng)
    assert is_new
    assert (first.parent, first.gain) == (chance, 14)
    np.testing.assert_array_equal(chance.board, ONE_EMPTY)  # la grille d'origine est intacte

    draws = [agent._draw_tile(chance, rng) for _ in range(2000)]
    assert len(chance.children) == 2  # une grille avec un 2, une avec un 4
    assert sum(new for _, new in draws) == 1  # la seconde grille n'est nouvelle qu'une fois
    share_of_4 = np.mean([node.board[0, 0] == 4 for node, _ in draws])
    assert share_of_4 == pytest.approx(0.1, abs=0.03)


def test_descend_tries_every_action_first():
    root = Node(BOARD)
    agent, rng = make_agent(), np.random.default_rng(0)
    for _ in range(3):
        node = agent._descend(root, rng)
        assert isinstance(node, Node)
        agent._backpropagate(node, 100)
    assert root.untried == []
    assert sorted(child.action for child in root.children) == list(game.legal_actions(BOARD))


def test_descend_stops_when_game_is_over():
    node = Node(BLOCKED)
    assert make_agent()._descend(node, np.random.default_rng(0)) is node


def test_many_tiles_after_one_action():
    """La différence avec UCT naïf : un même coup mène à plusieurs grilles."""
    root = Node(BOARD)
    agent, rng = make_agent(), np.random.default_rng(0)
    for _ in range(60):
        agent._backpropagate(agent._descend(root, rng), 100)
    assert root.visits == 60
    assert sum(child.visits for child in root.children) == 60
    assert all(len(child.children) > 1 for child in root.children)


@pytest.mark.parametrize("n", [1, 12])
def test_plays_legal_and_reproducible(n):
    agent = UCTChanceAgent(n, 1.0)
    board = BOARD.copy()
    assert agent.select_action(board, np.random.default_rng(0)) in game.legal_actions(board)
    np.testing.assert_array_equal(board, BOARD)
    assert play_game(agent, 7) == play_game(agent, 7)
