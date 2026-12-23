"""Flat UCB : effet d'une allocation adaptative."""

import numpy as np

from mc2048.agents.base import UCBAgent


class FlatUCBAgent(UCBAgent):
    """Comme Flat MC, mais UCB répartit les simulations à la racine."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        raise NotImplementedError
