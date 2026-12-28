"""Tests du budget en durée par coup (E4)."""

import time

import numpy as np
import pytest

from mc2048 import game
from mc2048.agents import flat
from mc2048.agents.flat import FlatMCAgent
from mc2048.agents.flat_ucb import FlatUCBAgent
from mc2048.agents.uct_chance import UCTChanceAgent
from mc2048.agents.uct_naive import UCTNaiveAgent

# Le coup « haut » est impossible ici : il reste 3 coups.
BOARD = np.array([[0, 2, 4, 0], [0] * 4, [0] * 4, [0] * 4], dtype=np.int64)

AGENTS = [
    FlatMCAgent(None, time_per_move_ms=20),
    FlatUCBAgent(None, c=1.0, time_per_move_ms=20),
    UCTNaiveAgent(None, c=1.0, time_per_move_ms=20),
    UCTChanceAgent(None, c=1.0, time_per_move_ms=20),
]


@pytest.mark.parametrize("agent", AGENTS)
def test_move_lasts_the_given_time(agent):
    rng = np.random.default_rng(0)
    agent.select_action(BOARD, rng)  # premier appel : compilation de Numba

    durations = []
    for _ in range(9):
        start = time.perf_counter()
        action = agent.select_action(BOARD, rng)
        durations.append(1000 * (time.perf_counter() - start))
        assert action in game.legal_actions(BOARD)
    assert min(durations) >= 20
    # Médiane et marge large : la machine des tests peut être ralentie par moments
    assert np.median(durations) < 40


def test_flat_shares_time_equally(monkeypatch):
    """Quel que soit le moment de l'arrêt, les coups ont le même nombre de simulations, à 1 près."""
    simulated = []

    def fake_simulate(board, action, rng, rollout, epsilon):
        simulated.append(action)
        return 0.0

    monkeypatch.setattr(flat, "simulate", fake_simulate)
    FlatMCAgent(None, time_per_move_ms=2).select_action(BOARD, np.random.default_rng(0))
    counts = [simulated.count(action) for action in game.legal_actions(BOARD)]
    assert min(counts) > 0
    assert max(counts) - min(counts) <= 1


@pytest.mark.parametrize("budget", [(None, None), (10, 20)])
def test_exactly_one_budget(budget):
    n_simulations, time_per_move_ms = budget
    with pytest.raises(ValueError):
        FlatMCAgent(n_simulations, time_per_move_ms=time_per_move_ms)
