"""UCT naïf : coût d'ignorer le hasard."""

import numpy as np

from mc2048.agents.base import UCBAgent


class UCTNaiveAgent(UCBAgent):
    """Arbre où chaque coup mène à un seul état enregistré."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        raise NotImplementedError
