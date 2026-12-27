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