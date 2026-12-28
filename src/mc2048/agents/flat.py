"""Flat Monte Carlo : référence sans arbre."""

from collections.abc import Iterator

import numpy as np

from mc2048.agents.base import MonteCarloAgent
from mc2048.game import legal_actions
from mc2048.rollouts import simulate


class FlatMCAgent(MonteCarloAgent):
    """Simulations réparties également entre les coups légaux, puis meilleure moyenne."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        actions = legal_actions(board)
        counts = [0] * len(actions)  # nombre de simulations de chaque coup
        totals = [0.0] * len(actions)  # somme des points de chaque coup

        for i in self._order(len(actions)):
            totals[i] += simulate(board, actions[i], rng, self.rollout, self.epsilon)
            counts[i] += 1

        best_action = actions[0]
        best_mean = -1.0
        for action, count, total in zip(actions, counts, totals, strict=True):
            if count == 0:
                continue  # budget plus petit que le nombre de coups
            if total / count > best_mean:
                best_mean = total / count
                best_action = action
        return int(best_action)

    def _order(self, n_actions: int) -> Iterator[int]:
        """Position du coup à simuler, pour chaque simulation du budget."""
        if self.time_per_move_ms is not None:
            # On ne sait pas combien de simulations seront faites : un coup après l'autre,
            # en boucle, pour que le partage soit égal quel que soit le moment de l'arrêt.
            for i in self.budget():
                yield i % n_actions
            return

        # Partage du budget. Exemple : 40 simulations pour 3 coups
        # donnent share = 13 et rest = 1, donc 14, 13 et 13.
        share = self.n_simulations // n_actions
        rest = self.n_simulations % n_actions
        for i in range(n_actions):
            n = share + 1 if i < rest else share
            for _ in range(n):
                yield i
