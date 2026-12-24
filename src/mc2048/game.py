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

def merge_line(line: np.ndarray) -> tuple[np.ndarray, int]:
    """Tasse et fusionne une ligne vers la gauche, sans modifier ``line``."""
    result = np.zeros(SIZE, dtype=np.int64)
    reward = 0
    pos = 0            # prochaine case libre dans result
    can_merge = False  # la dernière tuile posée peut-elle encore fusionner ?

    for value in line:
        if value == 0:
            continue # 1. Case vide 

        # 2. Même valeur que result[pos - 1], et can_merge est vrai : fusionner
        if can_merge and result[pos - 1] == value:
            result[pos - 1] = 2 * value
            reward += 2 * value
            can_merge = False
        
        # 3. Sinon : poser la tuile
        else :
            result[pos] = value
            pos += 1
            can_merge = True
        
    return result, reward


def move(board: np.ndarray, action: int) -> tuple[np.ndarray, int, bool]:
    """Joue ``action`` sans ajouter de tuile et sans modifier ``board``.

    Renvoie ``(grille, récompense, changé)``. La récompense est la somme des tuiles
    créées par fusion. ``changé`` vaut ``False`` si le coup est illégal.
    Une tuile issue d'une fusion ne peut pas fusionner une seconde fois.
    """
    result = np.zeros((SIZE, SIZE), dtype=np.int64)
    reward = 0

    for i in range(SIZE):
        if action == LEFT:
            merged, gain = merge_line(board[i, :])
            result[i, :] = merged
        elif action == RIGHT:
            merged, gain = merge_line(board[i, ::-1])
            result[i, ::-1] = merged
        elif action == UP:
            merged, gain = merge_line(board[:,i])
            result[:,i] = merged
        else:  
            merged, gain = merge_line(board[::-1,i])
            result[::-1,i] = merged
        reward += gain

    changed = not np.array_equal(board,result)  # vrai si result est différent de board
    
    return result, reward, changed



    


def legal_actions(board: np.ndarray) -> np.ndarray:
    """Actions qui modifient la grille, dans l'ordre croissant."""
    actions = []
    for action in ACTIONS:
        _, _, changed = move(board, action)
        if changed :
            actions.append(action)
    return np.array(actions, dtype=np.int64)
    


def is_terminal(board: np.ndarray) -> bool:
    """Vrai si aucun coup n'est légal. Atteindre 2048 n'arrête pas la partie."""
    return len(legal_actions(board))==0
    


def spawn_tile(board: np.ndarray, rng: np.random.Generator) -> None:
    """Ajoute, en place, une tuile sur une case vide choisie uniformément.

    La tuile vaut 2 avec probabilité 0,9 et 4 avec probabilité 0,1.
    """
    # 1. Repérer les cases vides : une ligne [ligne, colonne] par case vide
    empty = np.argwhere(board==0)

    # 2. En choisir une au hasard, avec la même chance pour chacune
    index = rng.integers(0,len(empty))
    row, col = empty[index]

    # 3. Choisir la valeur : 4 avec probabilité PROBA_TUILE_4, sinon 2
    if rng.random() < PROBA_TUILE_4 :
        board[row, col] = 4
    else:
        board[row, col] = 2
    


def new_game(rng: np.random.Generator) -> np.ndarray:
    """Grille de départ : vide, plus deux tuiles tirées par ``spawn_tile``."""
    board = np.zeros((SIZE, SIZE), dtype=np.int64)
    spawn_tile(board, rng) # ajouter une première tuile
    spawn_tile(board, rng)# ajouter une deuxième tuile
    return board
    
