"""Agents du projet, indexés par le nom utilisé dans ``experiments/configs``."""

from mc2048.agents.base import Agent
from mc2048.agents.flat import FlatMCAgent
from mc2048.agents.flat_ucb import FlatUCBAgent
from mc2048.agents.random import RandomAgent
from mc2048.agents.uct_chance import UCTChanceAgent
from mc2048.agents.uct_naive import UCTNaiveAgent

AGENTS: dict[str, type[Agent]] = {
    "random": RandomAgent,
    "flat": FlatMCAgent,
    "flat_ucb": FlatUCBAgent,
    "uct_naive": UCTNaiveAgent,
    "uct_chance": UCTChanceAgent,
}

__all__ = ["AGENTS", "Agent"]
