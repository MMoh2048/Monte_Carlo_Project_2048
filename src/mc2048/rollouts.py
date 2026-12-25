"""Politiques de simulation (rollouts).

Chaque fonction joue depuis ``board`` jusqu'à la fin de la partie, sans modifier
``board``, et renvoie la somme des récompenses obtenues pendant la simulation.

À FAIRE : ``greedy`` et ``corner`` en semaine 4 (E3).
"""

import numpy as np
from numba import njit

from mc2048.game import legal_actions, move, spawn_tile


@njit
def uniform(board: np.ndarray, rng: np.random.Generator) -> float:
    """Coup légal au hasard."""
    total = 0.0
    actions = legal_actions(board)
    while len(actions) > 0:
        action = actions[rng.integers(0, len(actions))]
        # move renvoie une nouvelle grille : celle reçue en argument reste intacte.
        board, reward, _ = move(board, action)
        total += reward
        spawn_tile(board, rng)
        actions = legal_actions(board)
    return total


def greedy(board: np.ndarray, rng: np.random.Generator, epsilon: float) -> float:
    """Fusion la plus rentable, ou coup légal au hasard avec probabilité ``epsilon``."""
    raise NotImplementedError


def corner(board: np.ndarray, rng: np.random.Generator, epsilon: float) -> float:
    """Premier coup légal dans l'ordre bas, gauche, droite, haut, avec la même part d'aléa."""
    raise NotImplementedError


ROLLOUTS = {"uniform": uniform, "greedy": greedy, "corner": corner}


def simulate(
    board: np.ndarray, action: int, rng: np.random.Generator, rollout: str, epsilon: float
) -> float:
    """Une simulation : ``action`` est imposée, la suite est jouée par le rollout.

    Renvoie les points du premier coup plus ceux du rollout. ``board`` n'est pas modifiée.
    """
    after, reward, _ = move(board, action)
    spawn_tile(after, rng)
    if rollout == "uniform":  # la seule politique sans epsilon
        return reward + uniform(after, rng)
    return reward + ROLLOUTS[rollout](after, rng, epsilon)
