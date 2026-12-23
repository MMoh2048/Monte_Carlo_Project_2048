"""Agent aléatoire : plancher de performance."""

import numpy as np

from mc2048.agents.base import Agent


class RandomAgent(Agent):
    """Coup légal uniforme."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        raise NotImplementedError
