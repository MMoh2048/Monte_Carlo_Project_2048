"""Petit essai : compare l'agent aléatoire, Flat MC et Flat UCB sur quelques parties.

Usage : python experiments/compare_agents.py
"""

import statistics
import time

from mc2048.agents.flat import FlatMCAgent
from mc2048.agents.flat_ucb import FlatUCBAgent
from mc2048.agents.random import RandomAgent
from mc2048.play import play_game

N_GAMES = 10


def try_agent(agent, label):
    start = time.perf_counter()
    scores = [play_game(agent, seed)["score"] for seed in range(N_GAMES)]
    duration = time.perf_counter() - start
    print(f"{label:<16} score moyen {statistics.mean(scores):>6.0f}   durée {duration:.1f} s")


try_agent(RandomAgent(), "Aléatoire")
try_agent(FlatMCAgent(40), "Flat MC, N = 40")
try_agent(FlatUCBAgent(40, c=0.3), "Flat UCB, N = 40")
