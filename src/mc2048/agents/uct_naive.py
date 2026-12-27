"""UCT naïf : coût d'ignorer le hasard."""

import math

import numpy as np

from mc2048.agents.base import UCBAgent
from mc2048.game import legal_actions, move, spawn_tile
from mc2048.rollouts import ROLLOUTS


class Node:
    """Une grille de l'arbre, avec les statistiques des simulations passées par elle."""

    def __init__(self, board: np.ndarray, gain: float = 0.0, parent=None, action=None):
        self.board = board
        self.gain = gain  # points marqués depuis la racine pour arriver ici
        self.parent = parent  # None pour la racine
        self.action = action  # coup qui mène du parent à ce nœud
        self.untried = [int(a) for a in legal_actions(board)]  # coups pas encore essayés
        self.children = []
        self.visits = 0  # nombre de simulations passées par ce nœud
        self.total = 0.0  # somme de leurs scores


class UCTNaiveAgent(UCBAgent):
    """Arbre où chaque coup mène à un seul état enregistré."""

    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        # Plus petit et plus grand score vus pendant cette recherche, pour normaliser Q.
        self.low = math.inf
        self.high = -math.inf

        root = Node(board)
        for _ in range(self.n_simulations):
            node = self._select(root)
            node = self._expand(node, rng)
            score = node.gain + self._rollout(node, rng)
            self._backpropagate(node, score)

        return self._best_action(root)

    def _best_action(self, root: Node) -> int:
        """Coup le plus visité. En cas d'égalité, la meilleure moyenne décide."""
        # À visites égales, comparer les totaux revient à comparer les moyennes.
        return max(root.children, key=lambda child: (child.visits, child.total)).action

    

    def _ucb(self, child: Node) -> float:
        """Score UCB d'un enfant : moyenne normalisée + bonus d'exploration."""
        # 1. Moyenne des scores de child
        mean = child.total / child.visits

        # 2. La ramener entre 0 et 1 avec self.low et self.high
        if self.high == self.low:
            q = 0.0
        else:
            q = (mean - self.low) / (self.high - self.low)

        # 3. Ajouter le bonus d'exploration
        bonus = self.c * math.sqrt(math.log(child.parent.visits) / child.visits)
        return q + bonus



    def _select(self, node: Node) -> Node:
        """Phase 1 : descend par UCB jusqu'à un nœud à agrandir ou une fin de partie."""
        # Tant que tous les coups de node ont été essayés ET qu'il a des enfants :
        while len (node.untried) == 0  and len(node.children)!=0:
            node = max(node.children, key=self._ucb)

        #     node devient son enfant de plus grand score UCB
        return node

    

    def _expand(self, node: Node, rng: np.random.Generator) -> Node:
        """Phase 2 : ajoute un enfant à node et le renvoie."""
        # Fin de partie : aucun coup à essayer
        if len(node.untried) == 0:
            return node

        # Retirer un coup au hasard
        action = node.untried.pop(rng.integers(len(node.untried)))

        # Jouer ce coup, puis ajouter une tuile
        board, reward, _ = move(node.board, action)
        spawn_tile(board, rng)

        # Créer l'enfant et le relier à son parent
        child = Node(board, node.gain + reward, node, action)
        
        node.children.append(child)

        return child

    

    def _rollout(self, node: Node, rng: np.random.Generator) -> float:
        """Phase 3 : finit la partie avec la politique de rollout (déjà écrite par B)."""
        if self.rollout == "uniform":  # la seule politique sans epsilon
            return ROLLOUTS["uniform"](node.board, rng)
        return ROLLOUTS[self.rollout](node.board, rng, self.epsilon)

    

    def _backpropagate(self, node: Node, score: float) -> None:
        """Phase 4 : enregistre score dans node et dans tous ses ancêtres."""
        # 1. Mettre à jour self.low et self.high avec score
        self.high= max(self.high, score)
        self.low= min(self.low, score)

        # 2. Tant que node n'est pas None :
        # ajouter 1 à visits, ajouter score à total, remonter au parent
        while node is not None :
            node.visits+= 1
            node.total+= score

            node= node.parent
            
        

       
