"""UCT avec nœuds de hasard : agent principal du projet."""

import numpy as np

from mc2048.agents.base import UCBAgent


class UCTChanceAgent(UCBAgent):
    """Arbre qui alterne nœuds de décision (UCB) et nœuds de hasard (tuile tirée)."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        raise NotImplementedError
