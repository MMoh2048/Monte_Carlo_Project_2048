"""Flat UCB : effet d'une allocation adaptative."""

import math

import numpy as np

from mc2048.agents.base import UCBAgent
from mc2048.game import legal_actions
from mc2048.rollouts import simulate


def normalize(value: float, low: float, high: float) -> float:
    """Ramène ``value`` entre 0 et 1 : ``low`` donne 0 et ``high`` donne 1."""
    if high == low:
        return 0.0  # tous les scores vus sont égaux : on évite de diviser par 0
    return (value - low) / (high - low)


def choose_ucb(counts: list, totals: list, low: float, high: float, c: float) -> int:
    """Renvoie la position du coup à simuler : celui qui a la meilleure note UCB."""
    # Un coup jamais essayé n'a pas de moyenne : on commence par lui.
    for i in range(len(counts)):
        if counts[i] == 0:
            return i

    n_total = sum(counts)
    best_i = 0
    best_score = -math.inf
    for i in range(len(counts)):
        mean = normalize(totals[i] / counts[i], low, high)
        bonus = c * math.sqrt(math.log(n_total) / counts[i])
        if mean + bonus > best_score:
            best_score = mean + bonus
            best_i = i
    return best_i


class FlatUCBAgent(UCBAgent):
    """Comme Flat MC, mais UCB répartit les simulations à la racine."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        actions = legal_actions(board)
        counts = [0] * len(actions)  # nombre de simulations de chaque coup
        totals = [0.0] * len(actions)  # somme des points de chaque coup
        low = math.inf  # plus petit score vu pendant cette décision
        high = -math.inf  # plus grand score vu

        for _ in range(self.n_simulations):
            i = choose_ucb(counts, totals, low, high, self.c)
            points = simulate(board, actions[i], rng, self.rollout, self.epsilon)
            counts[i] += 1
            totals[i] += points
            low = min(low, points)
            high = max(high, points)

        # On joue le coup le plus visité. En cas d'égalité, la meilleure moyenne décide.
        best_i = 0
        for i in range(1, len(actions)):
            if counts[i] > counts[best_i]:
                best_i = i
            elif counts[i] == counts[best_i] and totals[i] > totals[best_i]:
                best_i = i  # même nombre de visites : comparer les totaux suffit
        return int(actions[best_i])
