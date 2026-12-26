"""UCT avec nœuds de hasard : agent principal du projet."""

import math

import numpy as np

from mc2048.agents.uct_naive import Node, UCTNaiveAgent
from mc2048.game import move, spawn_tile


class ChanceNode:
    """Grille obtenue après un coup, avant l'apparition de la tuile."""

    def __init__(self, board: np.ndarray, gain: float, parent: Node, action: int):
        self.board = board  # grille sans la nouvelle tuile
        self.gain = gain  # points marqués depuis la racine, ce coup compris
        self.parent = parent  # nœud de décision d'où vient le coup
        self.action = action
        self.children = {}  # une entrée par tuile déjà tirée ici
        self.visits = 0
        self.total = 0.0


class UCTChanceAgent(UCTNaiveAgent):
    """Arbre qui alterne nœuds de décision (UCB) et nœuds de hasard (tuile tirée).

    ``_ucb``, ``_rollout`` et ``_backpropagate`` sont ceux de UCT naïf. Les enfants d'un
    nœud de décision (``Node``) sont ici des nœuds de hasard (``ChanceNode``).
    """

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        self.low = math.inf
        self.high = -math.inf

        root = Node(board)
        for _ in range(self.n_simulations):
            node = self._descend(root, rng)
            score = node.gain + self._rollout(node, rng)
            self._backpropagate(node, score)

        return max(root.children, key=lambda child: child.visits).action
    

    def _try_action(self, node: Node, rng: np.random.Generator) -> ChanceNode:
        """Essaie un coup nouveau : crée son nœud de hasard, sans ajouter de tuile."""
        # Retirer un coup au hasard (comme dans _expand)
        action = node.untried.pop(rng.integers(len(node.untried)))

        # Jouer ce coup
        board, reward, _ = move(node.board, action)

        # Créer le nœud de hasard et le relier à son parent
        chance = ChanceNode(board,node.gain + reward, node, action)
        node.children.append(chance)
        return chance

    

    def _draw_tile(self, chance: ChanceNode, rng: np.random.Generator) -> tuple[Node, bool]:
        """Tire une tuile. Renvoie le nœud de décision obtenu et s'il est nouveau."""
        # 1. Copier chance.board, puis ajouter une tuile sur la copie
        # 2. key = board.tobytes() : identifie la grille obtenue
        # 3. key déjà dans chance.children : renvoyer ce nœud et False
        # 4. Sinon : créer le Node (même gain, parent = chance), le ranger dans
        #    chance.children[key], puis le renvoyer avec True
        raise NotImplementedError

    def _descend(self, node: Node, rng: np.random.Generator) -> Node:
        """Phases 1 et 2 : descend dans l'arbre jusqu'à une grille nouvelle ou bloquée."""
        # Tant qu'il reste des coups à essayer OU qu'il y a des enfants :
        #     s'il reste un coup à essayer : chance = _try_action
        #     sinon : chance = enfant de plus grande note UCB
        #     tirer une tuile depuis chance
        #     si la grille est nouvelle : la renvoyer
        #     sinon : continuer depuis cette grille
        # Fin de partie : renvoyer node
        raise NotImplementedError
