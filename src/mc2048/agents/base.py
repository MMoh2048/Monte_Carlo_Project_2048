"""Interface commune à tous les agents."""

import time
from abc import ABC, abstractmethod
from collections.abc import Iterator

import numpy as np


class Agent(ABC):
    """Un agent choisit un coup légal à partir d'une grille."""

    @abstractmethod
    def select_action(self, board: np.ndarray, rng: np.random.Generator) -> int:
        """Renvoie un coup légal. ``board`` n'est pas terminale et ne doit pas être modifiée."""


class MonteCarloAgent(Agent):
    """Base des agents à simulations.

    Le budget par décision est donné d'une seule façon, l'autre valeur restant à ``None`` :
    - ``n_simulations`` : nombre total N de simulations, tous coups confondus (E1 à E3) ;
    - ``time_per_move_ms`` : durée en millisecondes (E4).
    """

    def __init__(
        self,
        n_simulations: int | None,
        rollout: str = "uniform",
        epsilon: float = 0.0,
        time_per_move_ms: float | None = None,
    ):
        if (n_simulations is None) == (time_per_move_ms is None):
            raise ValueError("Donner n_simulations ou time_per_move_ms, et un seul des deux")
        self.n_simulations = n_simulations
        self.rollout = rollout
        self.epsilon = epsilon
        self.time_per_move_ms = time_per_move_ms

    def budget(self) -> Iterator[int]:
        """Numéros des simulations d'une décision : 0, 1, 2, ... jusqu'à épuiser le budget."""
        if self.time_per_move_ms is None:
            yield from range(self.n_simulations)
            return

        end = time.perf_counter() + self.time_per_move_ms / 1000
        i = 0
        while i == 0 or time.perf_counter() < end:  # toujours au moins une simulation
            yield i
            i += 1


class UCBAgent(MonteCarloAgent):
    """Base des agents qui utilisent UCB, avec une constante d'exploration ``c``.

    Q doit être ramené entre 0 et 1 (par exemple avec le minimum et le maximum observés
    pendant la recherche), sinon ``c`` change de sens au cours de la partie.
    """

    def __init__(
        self,
        n_simulations: int | None,
        c: float,
        rollout: str = "uniform",
        epsilon: float = 0.0,
        time_per_move_ms: float | None = None,
    ):
        super().__init__(n_simulations, rollout, epsilon, time_per_move_ms)
        self.c = c
