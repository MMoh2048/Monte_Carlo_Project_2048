"""Règles et simulateur de 2048.

Conventions partagées par tout le projet :

- une grille est un tableau NumPy ``(4, 4)`` d'entiers ``int64`` qui contient les
  vraies valeurs des tuiles (0 pour une case vide) ;
- une action est un entier : ``LEFT``, ``RIGHT``, ``UP`` ou ``DOWN`` ;
- l'aléa passe toujours par un ``numpy.random.Generator`` donné en argument, pour
  qu'une partie soit reproductible à partir de sa graine.

"""

import numpy as np
from numba import njit

SIZE = 4
LEFT, RIGHT, UP, DOWN = 0, 1, 2, 3
ACTIONS = (LEFT, RIGHT, UP, DOWN)
PROBA_TUILE_4 = 0.1

@njit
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

@njit
def move(board: np.ndarray, action: int) -> tuple[np.ndarray, int, bool]:
    """Joue ``action`` sans ajouter de tuile et sans modifier ``board``.

    Renvoie ``(grille, récompense, changé)``. La récompense est la somme des tuiles
    créées par fusion. ``changé`` vaut ``False`` si le coup est illégal.
    Une tuile issue d'une fusion ne peut pas fusionner une seconde fois.
    """
    result = np.zeros((SIZE, SIZE), dtype=np.int64)
    reward = 0
    changed = False

    for i in range(SIZE):
        pos = 0            # prochaine case libre
        last = 0           # dernière tuile posée
        can_merge = False  # peut-elle encore fusionner ?

        for j in range(SIZE):
            # 1. Lire la tuile, en partant du bord vers lequel on pousse
            if action == LEFT:
                value = board[i, j]
            elif action == RIGHT:
                value = board[i, SIZE - 1 - j]
            elif action == UP:
                value = board[j, i]
            else:
                value = board[SIZE - 1 - j, i]

            if value == 0:
                continue

            # 2. Choisir la case d'arrivée
            if can_merge and last == value:   # fusionner
                target = pos - 1
                value = 2 * value
                reward += value
                can_merge = False
                changed = True
            else:                             # poser
                target = pos
                pos += 1
                last = value
                can_merge = True
                if target != j:               # la tuile a bougé
                    changed = True

            # 3. Écrire dans result, avec les mêmes indices qu'à la lecture
            if action == LEFT:
                result[i, target] = value
            elif action == RIGHT:
                result[i, SIZE - 1 - target] = value
            elif action == UP:
                result[target, i] = value
            else:
                result[SIZE - 1 - target, i] = value

    return result, reward, changed



    

@njit
def legal_actions(board: np.ndarray) -> np.ndarray:
    """Actions qui modifient la grille, dans l'ordre croissant."""
    left = right = up = down = False

    for i in range(SIZE):
        for j in range(SIZE - 1):
            # Deux voisines sur une ligne : a est à gauche de b
            a, b = board[i, j], board[i, j + 1]
            if a == 0 and b != 0:
                left = True
            elif a!=0 and b ==0 :            # tuile puis vide
                right= True
            elif a!=0 and  a==b:            # deux tuiles égales, non vides
                right=True 
                left=True
            # Deux voisines sur une colonne : a est au-dessus de b
            a, b = board[j,i], board[j+1, i]
            if a==0 and b!=0 :
                up= True
            elif a!=0 and b==0:
                down = True
            elif a!=0 and a==b:
                up=True
                down=True         # même raisonnement avec up et down

    actions = np.empty(4, dtype=np.int64)
    n = 0
    for action, legal in ((LEFT, left), (RIGHT, right), (UP, up), (DOWN, down)):
        if legal:
            actions[n] = action
            n += 1
    return actions[:n]
    

@njit
def is_terminal(board: np.ndarray) -> bool:
    """Vrai si aucun coup n'est légal. Atteindre 2048 n'arrête pas la partie."""
    return len(legal_actions(board))==0
    

@njit
def spawn_tile(board: np.ndarray, rng: np.random.Generator) -> None:
    """Ajoute, en place, une tuile sur une case vide choisie uniformément.

    La tuile vaut 2 avec probabilité 0,9 et 4 avec probabilité 0,1.
    """
    # 1. Compter les cases vides
    n_empty = 0
    for i in range(SIZE):
        for j in range(SIZE):
            if board[i,j] == 0:
                n_empty += 1

    # 2. Tirer un numéro, puis avancer jusqu'à cette case vide
    index = rng.integers(0, n_empty)
    row = col = 0
    for i in range(SIZE):
        for j in range(SIZE):
            if board[i, j] == 0:
                if index == 0 :
                    row, col = i,j 
                index -= 1

    # 3. Choisir la valeur : 4 avec probabilité PROBA_TUILE_4, sinon 2
    if rng.random() < PROBA_TUILE_4 :
        board[row, col] = 4
    else:
        board[row, col] = 2
    

@njit
def new_game(rng: np.random.Generator) -> np.ndarray:
    """Grille de départ : vide, plus deux tuiles tirées par ``spawn_tile``."""
    board = np.zeros((SIZE, SIZE), dtype=np.int64)
    spawn_tile(board, rng) # ajouter une première tuile
    spawn_tile(board, rng)# ajouter une deuxième tuile
    return board
    
