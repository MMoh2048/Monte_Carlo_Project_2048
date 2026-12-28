"""Tests du lanceur d'expériences."""

import importlib
import sys
from pathlib import Path

import pytest

EXPERIMENTS = Path(__file__).parents[1] / "experiments"
sys.path.insert(0, str(EXPERIMENTS))  # experiments/ n'est pas un paquet installé
run = importlib.import_module("run")

CONFIG = {
    "name": "mini",
    "agents": ["random", "flat", "flat_ucb"],
    "n_simulations": [2, 4],
    "rollouts": ["uniform"],
    "c": [0.3],
    "n_games": 2,
    "first_seed": 500,
}


def test_list_settings():
    """1 réglage pour random, 2 pour flat (deux N), 4 pour flat_ucb (deux N, deux c)."""
    settings = run.list_settings(CONFIG | {"c": [0.3, 1.0]})
    agents = [setting["agent"] for setting in settings]
    assert [agents.count(name) for name in CONFIG["agents"]] == [1, 2, 4]


def test_missing_value_is_reported():
    config = {key: value for key, value in CONFIG.items() if key != "c"}
    problems = {s["agent"]: run.find_problem(s) for s in run.list_settings(config)}
    assert problems["flat"] is None
    assert problems["flat_ucb"].startswith("c à fixer")


def test_missing_code_is_reported(monkeypatch):
    def not_written(self, board, rng):
        raise NotImplementedError

    monkeypatch.setattr(run.AGENTS["flat"], "select_action", not_written)
    problems = {s["agent"]: run.find_problem(s) for s in run.list_settings(CONFIG)}
    assert problems["random"] is None
    assert "pas encore codé" in problems["flat"]


def test_equal_time(tmp_path):
    """À temps égal, la durée remplace N ; relancer ne rejoue rien."""
    config = {key: value for key, value in CONFIG.items() if key != "n_simulations"}
    config |= {"time_per_move_ms": 1, "agents": ["flat", "flat_ucb"]}
    path = run.run_experiment(config, tmp_path)
    rows = run.read_rows(path)
    assert len(rows) == 4
    assert list(rows[0]) == run.TIMED_RESULT_FIELDS
    assert {(row["n_simulations"], row["time_per_move_ms"]) for row in rows} == {("", "1")}

    before = path.read_text(encoding="utf-8")
    run.run_experiment(config, tmp_path)
    assert path.read_text(encoding="utf-8") == before


def test_rollout_by_agent():
    """Un agent cité dans rollout_by_agent garde ce seul rollout ; les autres, la liste."""
    config = CONFIG | {"epsilon": 0.1, "rollout_by_agent": {"flat_ucb": "corner"}}
    rollouts = {s["agent"]: s["rollout"] for s in run.list_settings(config)}
    assert rollouts == {"random": None, "flat": "uniform", "flat_ucb": "corner"}


def test_two_budgets_are_refused(tmp_path):
    with pytest.raises(SystemExit):
        run.run_experiment(CONFIG | {"agents": ["flat"], "time_per_move_ms": 1}, tmp_path)


def test_csv_resume_and_replay(tmp_path):
    path = run.run_experiment(CONFIG, tmp_path, workers=2)
    rows = run.read_rows(path)

    # Une ligne par partie : 5 réglages x 2 graines.
    assert len(rows) == 10
    assert list(rows[0]) == run.RESULT_FIELDS
    assert {row["seed"] for row in rows} == {"500", "501"}

    # Relancer ne rejoue rien ; demander une partie de plus ajoute 5 lignes.
    before = path.read_text(encoding="utf-8")
    run.run_experiment(CONFIG, tmp_path)
    assert path.read_text(encoding="utf-8") == before
    run.run_experiment(CONFIG | {"n_games": 3}, tmp_path)
    assert len(run.read_rows(path)) == 15
    assert path.read_text(encoding="utf-8").startswith(before)

    # Chaque partie se rejoue à l'identique depuis sa ligne.
    for row in rows:
        replayed = run.play_one(run.game_from_row(row), commit="")
        for name in ["score", "max_tile", "n_moves"]:
            assert str(replayed[name]) == row[name]
