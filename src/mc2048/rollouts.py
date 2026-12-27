"""Politiques de simulation (rollouts).

Chaque fonction joue depuis ``board`` jusqu'à la fin de la partie, sans modifier
``board``, et renvoie la somme des récompenses obtenues pendant la simulation.
"""

import numpy as np
from numba import njit

from mc2048.game import DOWN, LEFT, RIGHT, UP, legal_actions, move, spawn_tile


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


@njit
def greedy_action(board: np.ndarray, actions: np.ndarray, rng: np.random.Generator) -> int:
    """Coup qui rapporte le plus de points tout de suite. Égalité : tirage au sort."""
    best_reward = -1
    best_actions = np.empty(4, dtype=np.int64)  # les coups à égalité en tête
    n_best = 0
    for action in actions:
        _, reward, _ = move(board, action)
        if reward > best_reward:  # nouveau meilleur coup : on repart de zéro
            best_reward = reward
            n_best = 0
        if reward == best_reward:
            best_actions[n_best] = action
            n_best += 1
    return best_actions[rng.integers(0, n_best)]


@njit
def greedy(board: np.ndarray, rng: np.random.Generator, epsilon: float) -> float:
    """Fusion la plus rentable, ou coup légal au hasard avec probabilité ``epsilon``."""
    total = 0.0
    actions = legal_actions(board)
    while len(actions) > 0:
        if rng.random() < epsilon:
            action = actions[rng.integers(0, len(actions))]
        else:
            action = greedy_action(board, actions, rng)
        board, reward, _ = move(board, action)
        total += reward
        spawn_tile(board, rng)
        actions = legal_actions(board)
    return total


@njit
def corner_action(actions: np.ndarray) -> int:
    """Premier coup légal dans l'ordre bas, gauche, droite, haut."""
    for wanted in (DOWN, LEFT, RIGHT, UP):
        for action in actions:
            if action == wanted:
                return wanted
    return -1  # jamais atteint : il y a toujours au moins un coup légal


@njit
def corner(board: np.ndarray, rng: np.random.Generator, epsilon: float) -> float:
    """Premier coup légal dans l'ordre bas, gauche, droite, haut, avec la même part d'aléa."""
    total = 0.0
    actions = legal_actions(board)
    while len(actions) > 0:
        if rng.random() < epsilon:
            action = actions[rng.integers(0, len(actions))]
        else:
            action = corner_action(actions)
        board, reward, _ = move(board, action)
        total += reward
        spawn_tile(board, rng)
        actions = legal_actions(board)
    return total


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
