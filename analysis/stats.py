"""Analyse statistique des parties. À FAIRE (semaine 6)."""

import numpy as np


def bootstrap_mean_ci(
    scores: np.ndarray, rng: np.random.Generator, level: float = 0.95
) -> tuple[float, float]:
    """Intervalle de confiance bootstrap du score moyen."""
    raise NotImplementedError


def wilson_ci(successes: int, n: int, level: float = 0.95) -> tuple[float, float]:
    """Intervalle de Wilson, pour les taux d'atteinte de 2048 et 4096."""
    raise NotImplementedError


def compare_scores(a: np.ndarray, b: np.ndarray) -> tuple[float, float]:
    """Test de Mann-Whitney : renvoie ``(p-valeur, taille d'effet)``."""
    raise NotImplementedError


def holm(p_values: np.ndarray) -> np.ndarray:
    """P-valeurs ajustées par la correction de Holm."""
    raise NotImplementedError
