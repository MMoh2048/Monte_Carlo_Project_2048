"""Agent aléatoire : plancher de performance."""

import numpy as np

from mc2048.agents.base import Agent
from mc2048.game import legal_actions


class RandomAgent(Agent):
    """Coup légal uniforme."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        actions = legal_actions(board)
        return int(rng.choice(actions))
