"""Règles et simulateur de 2048.

Conventions partagées par tout le projet :

- une grille est un tableau NumPy ``(4, 4)`` d'entiers ``int64`` qui contient les
  vraies valeurs des tuiles (0 pour une case vide) ;
- une action est un entier : ``LEFT``, ``RIGHT``, ``UP`` ou ``DOWN`` ;
- l'aléa passe toujours par un ``numpy.random.Generator`` donné en argument, pour
  qu'une partie soit reproductible à partir de sa graine.

À FAIRE (semaine 1) : écrire ces fonctions et les compiler avec ``@numba.njit``.
Numba accepte un ``Generator`` en argument d'une fonction compilée.
"""

import numpy as np

SIZE = 4
LEFT, RIGHT, UP, DOWN = 0, 1, 2, 3
ACTIONS = (LEFT, RIGHT, UP, DOWN)
PROBA_TUILE_4 = 0.1


def move(board: np.ndarray, action: int) -> tuple[np.ndarray, int, bool]:
    """Joue ``action`` sans ajouter de tuile et sans modifier ``board``.

    Renvoie ``(grille, récompense, changé)``. La récompense est la somme des tuiles
    créées par fusion. ``changé`` vaut ``False`` si le coup est illégal.
    Une tuile issue d'une fusion ne peut pas fusionner une seconde fois.
    """
    raise NotImplementedError


def legal_actions(board: np.ndarray) -> np.ndarray:
    """Actions qui modifient la grille, dans l'ordre croissant."""
    raise NotImplementedError


def is_terminal(board: np.ndarray) -> bool:
    """Vrai si aucun coup n'est légal. Atteindre 2048 n'arrête pas la partie."""
    raise NotImplementedError


def spawn_tile(board: np.ndarray, rng: np.random.Generator) -> None:
    """Ajoute, en place, une tuile sur une case vide choisie uniformément.

    La tuile vaut 2 avec probabilité 0,9 et 4 avec probabilité 0,1.
    """
    raise NotImplementedError


def new_game(rng: np.random.Generator) -> np.ndarray:
    """Grille de départ : vide, plus deux tuiles tirées par ``spawn_tile``."""
    raise NotImplementedError
