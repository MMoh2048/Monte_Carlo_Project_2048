"""Analyse statistique des parties."""

import numpy as np
from scipy.stats import mannwhitneyu, norm


def bootstrap_mean_ci(
    scores: np.ndarray, rng: np.random.Generator, level: float = 0.95
) -> tuple[float, float]:
    """Intervalle de confiance bootstrap du score moyen."""
    n = len(scores)

    # 1. Tirer 10 000 fois n numéros de parties, avec remise : une ligne par tirage
    index = rng.integers(0,n , size=(10_000, n))

    # 2. Moyenne de chaque tirage, donc de chaque ligne
    means = scores[index].mean(axis=1)

    # 3. Couper la même part de chaque côté (2,5 % si level = 0,95)
    alpha = 1 - level
    low, high = np.quantile(means, [alpha / 2, 1 - alpha / 2])
    return float(low), float(high)



def wilson_ci(successes: int, n: int, level: float = 0.95) -> tuple[float, float]:
    """Intervalle de Wilson, pour les taux d'atteinte de 2048 et 4096."""
    p = successes/n                              # taux observé
    z = norm.ppf(1 - (1 - level) / 2)     # 1,96 si level = 0,95

    denominator = 1 + z**2 / n
    center = (p + z**2 / (2 * n)) / denominator
    margin = z / denominator * np.sqrt(((p*(1-p))/n)+((z**2)/(4*(n**2))))
    return float(center - margin), float(center + margin)


def compare_scores(a: np.ndarray, b: np.ndarray) -> tuple[float, float]:
    """Test de Mann-Whitney : renvoie ``(p-valeur, taille d'effet)``.

    La taille d'effet est la part des duels gagnés par ``a`` (0,5 = agents équivalents).
    """
    result = mannwhitneyu(a, b, alternative="two-sided")

    # result.statistic = nombre de duels gagnés par a
    effect = result.statistic / (len(a) * len(b))
    return float(result.pvalue), float(effect)


def holm(p_values: np.ndarray) -> np.ndarray:
    """P-valeurs ajustées par la correction de Holm."""
    m = len(p_values)
    order = np.argsort(p_values)   # positions, de la plus petite p-valeur à la plus grande
    adjusted = np.zeros(m)
    largest = 0.0                  # plus grande valeur vue jusque-là

    for rank, i in enumerate(order):
        value = p_values[i] * (m-rank)          # 4, puis 3, puis 2, puis 1 si m = 4
        largest = max(largest, value)
        adjusted[i] = min(largest, 1.0)    # une probabilité ne dépasse pas 1
    return adjusted
