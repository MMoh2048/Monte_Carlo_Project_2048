"""Joue une partie complète avec n'importe quel agent."""

import numpy as np

from mc2048.agents.base import Agent
from mc2048.game import is_terminal, move, new_game, spawn_tile


def play_game(agent: Agent, seed: int) -> dict:
    """Joue une partie et renvoie ses résultats. Même graine = même partie."""
    rng = np.random.default_rng(seed)
    board = new_game(rng)
    score = 0
    n_moves = 0

    while not is_terminal(board):
        action = agent.select_action(board, rng)
        board, reward, changed = move(board, action)
        if not changed:
            raise ValueError(f"Coup illégal : {action}")
        score += reward
        spawn_tile(board, rng)
        n_moves += 1

    # Mêmes noms que les colonnes de RESULT_FIELDS dans experiments/run.py.
    return {
        "seed": seed,
        "score": int(score),
        "max_tile": int(board.max()),
        "n_moves": n_moves,
    }
