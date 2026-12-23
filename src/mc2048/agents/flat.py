"""Flat Monte Carlo : référence sans arbre."""

import numpy as np

from mc2048.agents.base import MonteCarloAgent


class FlatMCAgent(MonteCarloAgent):
    """Simulations réparties également entre les coups légaux, puis meilleure moyenne."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        raise NotImplementedError
