"""Tests de l'analyse statistique."""

import importlib
import sys
from pathlib import Path

import numpy as np
import pytest

ANALYSIS = Path(__file__).parents[1] / "analysis"
sys.path.insert(0, str(ANALYSIS))  # analysis/ n'est pas un paquet installé
stats = importlib.import_module("stats")

# Flat MC, N = 40, graines 0 à 9.
SCORES = np.array([6996, 27132, 16076, 15976, 23288, 26268, 7060, 12304, 14308, 13692])


def test_bootstrap_contains_the_mean():
    low, high = stats.bootstrap_mean_ci(SCORES, np.random.default_rng(0))
    assert low < SCORES.mean() < high


def test_bootstrap_is_reproducible():
    a = stats.bootstrap_mean_ci(SCORES, np.random.default_rng(0))
    b = stats.bootstrap_mean_ci(SCORES, np.random.default_rng(0))
    assert a == b


def test_bootstrap_matches_the_classic_formula():
    """Avec beaucoup de valeurs, on retrouve moyenne ± 1,96 erreur standard."""
    x = np.random.default_rng(0).normal(100, 10, 400)
    error = x.std(ddof=1) / np.sqrt(len(x))
    low, high = stats.bootstrap_mean_ci(x, np.random.default_rng(1))
    assert low == pytest.approx(x.mean() - 1.96 * error, abs=0.1)
    assert high == pytest.approx(x.mean() + 1.96 * error, abs=0.1)


def test_bootstrap_identical_scores():
    low, high = stats.bootstrap_mean_ci(np.full(20, 500), np.random.default_rng(0))
    assert low == high == 500


def test_bootstrap_higher_level_is_wider():
    low_80, high_80 = stats.bootstrap_mean_ci(SCORES, np.random.default_rng(0), level=0.80)
    low_95, high_95 = stats.bootstrap_mean_ci(SCORES, np.random.default_rng(0), level=0.95)
    assert low_95 < low_80
    assert high_95 > high_80

def test_wilson_known_values():
    """Valeurs de référence calculées avec scipy (binomtest, méthode de Wilson)."""
    assert stats.wilson_ci(8, 10) == pytest.approx((0.4902, 0.9433), abs=1e-4)
    assert stats.wilson_ci(208, 260) == pytest.approx((0.7472, 0.8441), abs=1e-4)


def test_wilson_stays_between_0_and_1():
    low, high = stats.wilson_ci(10, 10)
    assert 0.7 < low < 0.75
    assert high == pytest.approx(1)
    low, high = stats.wilson_ci(0, 10)
    assert low == pytest.approx(0)
    assert 0.25 < high < 0.3


def test_wilson_higher_level_is_wider():
    low_80, high_80 = stats.wilson_ci(8, 10, level=0.80)
    low_95, high_95 = stats.wilson_ci(8, 10, level=0.95)
    assert low_95 < low_80
    assert high_95 > high_80

def test_compare_effect_is_the_share_of_won_duels():
    """9 duels : a gagne 5 fois, plus une égalité qui compte pour un demi."""
    _, effect = stats.compare_scores(np.array([10, 30, 50]), np.array([10, 20, 40]))
    assert effect == pytest.approx(5.5 / 9)


def test_compare_clearly_different():
    a = np.arange(100, 150)
    b = np.arange(0, 50)
    p_value, effect = stats.compare_scores(a, b)
    assert p_value < 0.001
    assert effect == 1


def test_compare_identical_scores():
    p_value, effect = stats.compare_scores(SCORES, SCORES)
    assert p_value > 0.9
    assert effect == pytest.approx(0.5)


def test_compare_is_symmetric():
    p_ab, effect_ab = stats.compare_scores(SCORES, SCORES + 3000)
    p_ba, effect_ba = stats.compare_scores(SCORES + 3000, SCORES)
    assert p_ab == pytest.approx(p_ba)
    assert effect_ab == pytest.approx(1 - effect_ba)

def test_holm_known_example():
    adjusted = stats.holm(np.array([0.01, 0.04, 0.03, 0.005]))
    assert adjusted == pytest.approx([0.03, 0.06, 0.06, 0.02])


def test_holm_never_exceeds_1():
    assert stats.holm(np.array([0.5, 0.6, 0.9])) == pytest.approx([1, 1, 1])


def test_holm_single_comparison_is_unchanged():
    assert stats.holm(np.array([0.03])) == pytest.approx([0.03])


def test_holm_does_not_modify_its_input():
    p_values = np.array([0.04, 0.01])
    stats.holm(p_values)
    assert p_values.tolist() == [0.04, 0.01]