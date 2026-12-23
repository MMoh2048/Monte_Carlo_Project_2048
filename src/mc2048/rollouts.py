"""Politiques de simulation (rollouts).

Chaque fonction joue depuis ``board`` jusqu'à la fin de la partie, sans modifier
``board``, et renvoie la somme des récompenses obtenues pendant la simulation.

À FAIRE : ``uniform`` en semaine 2 (Flat MC), les deux autres en semaine 4 (E3).
"""

import numpy as np


def uniform(board: np.ndarray, rng: np.random.Generator) -> float:
    """Coup légal au hasard."""
    raise NotImplementedError


def greedy(board: np.ndarray, rng: np.random.Generator, epsilon: float) -> float:
    """Fusion la plus rentable, ou coup légal au hasard avec probabilité ``epsilon``."""
    raise NotImplementedError


def corner(board: np.ndarray, rng: np.random.Generator, epsilon: float) -> float:
    """Premier coup légal dans l'ordre bas, gauche, droite, haut, avec la même part d'aléa."""
    raise NotImplementedError


ROLLOUTS = {"uniform": uniform, "greedy": greedy, "corner": corner}
