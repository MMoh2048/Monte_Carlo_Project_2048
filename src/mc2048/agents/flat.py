"""Flat Monte Carlo : référence sans arbre."""

import numpy as np

from mc2048.agents.base import MonteCarloAgent
from mc2048.game import legal_actions
from mc2048.rollouts import simulate


class FlatMCAgent(MonteCarloAgent):
    """Simulations réparties également entre les coups légaux, puis meilleure moyenne."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        actions = legal_actions(board)

        # Partage du budget. Exemple : 40 simulations pour 3 coups
        # donnent share = 13 et rest = 1, donc 14, 13 et 13.
        share = self.n_simulations // len(actions)
        rest = self.n_simulations % len(actions)

        best_action = actions[0]
        best_mean = -1.0

        for i, action in enumerate(actions):
            n = share
            if i < rest:
                n += 1
            if n == 0:
                continue  # budget plus petit que le nombre de coups

            total = 0
            for _ in range(n):
                total += simulate(board, action, rng, self.rollout, self.epsilon)
            mean = total / n

            if mean > best_mean:
                best_mean = mean
                best_action = action

        return int(best_action)
