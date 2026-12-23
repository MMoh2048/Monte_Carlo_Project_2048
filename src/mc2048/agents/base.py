"""Interface commune à tous les agents."""

from abc import ABC, abstractmethod

import numpy as np


class Agent(ABC):
    """Un agent choisit un coup légal à partir d'une grille."""

    @abstractmethod
    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        """Renvoie un coup légal. ``board`` n'est pas terminale et ne doit pas être modifiée."""


class MonteCarloAgent(Agent):
    """Base des agents à simulations.

    ``n_simulations`` est le budget total N par décision, tous coups confondus : c'est
    lui qui rend les agents comparables.
    """

    def __init__(self, n_simulations: int, rollout: str = "uniform", epsilon: float = 0.0):
        self.n_simulations = n_simulations
        self.rollout = rollout
        self.epsilon = epsilon


class UCBAgent(MonteCarloAgent):
    """Base des agents qui utilisent UCB, avec une constante d'exploration ``c``.

    Q doit être ramené entre 0 et 1 (par exemple avec le minimum et le maximum observés
    pendant la recherche), sinon ``c`` change de sens au cours de la partie.
    """

    def __init__(
        self, n_simulations: int, c: float, rollout: str = "uniform", epsilon: float = 0.0
    ):
        super().__init__(n_simulations, rollout, epsilon)
        self.c = c
