"""Cohérence entre les configurations d'expériences et le code."""

import tomllib
from pathlib import Path

import pytest

from mc2048.agents import AGENTS
from mc2048.rollouts import ROLLOUTS

CONFIGS = {
    path.stem: tomllib.loads(path.read_text(encoding="utf-8"))
    for path in (Path(__file__).parents[1] / "experiments" / "configs").glob("*.toml")
}


def test_four_experiments():
    assert len(CONFIGS) == 4


@pytest.mark.parametrize("name", sorted(CONFIGS))
def test_config_refers_to_existing_code(name):
    config = CONFIGS[name]
    assert config["name"] == name
    assert set(config["agents"]) <= set(AGENTS)
    assert set(config.get("rollouts", [])) <= set(ROLLOUTS)
    assert set(config.get("rollout_by_agent", {})) <= set(config["agents"])
    assert set(config.get("rollout_by_agent", {}).values()) <= set(ROLLOUTS)


def test_tuning_seeds_are_reserved():
    def seeds(config):
        return set(range(config["first_seed"], config["first_seed"] + config["n_games"]))

    tuning = seeds(CONFIGS["e2_exploration"])
    for name, config in CONFIGS.items():
        if name != "e2_exploration":
            assert tuning.isdisjoint(seeds(config)), name
