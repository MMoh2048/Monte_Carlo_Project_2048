"""Tests du calcul des chiffres pour l'onglet Résultats du site."""

import importlib
import json
import sys
from pathlib import Path

import pandas as pd
import pytest

pytest.importorskip("scipy")
pytest.importorskip("matplotlib")

ROOT = Path(__file__).parents[1]
sys.path.insert(0, str(ROOT / "analysis"))  # analysis/ n'est pas un paquet installé
export_site = importlib.import_module("export_site")


def test_site_results_are_up_to_date():
    """Le fichier du site correspond aux CSV : sinon, relancer analysis/export_site.py."""
    saved = json.loads((ROOT / "site" / "data" / "results.json").read_text(encoding="utf-8"))
    computed = json.loads(json.dumps(export_site.export_results(ROOT / "results")))
    assert saved["e1"]["rates"] == computed["e1"]["rates"]
    for agent, rows in computed["e1"]["scores"].items():
        assert [row["mean"] for row in saved["e1"]["scores"][agent]] == [r["mean"] for r in rows]
    assert [row["mean"] for row in saved["e4"]["scores"]] == [
        row["mean"] for row in computed["e4"]["scores"]
    ]


def test_export_rates():
    results = pd.DataFrame({"agent": ["flat"] * 4, "max_tile": [1024, 2048, 4096, 2048]})
    assert export_site.export_rates(results) == {"flat": {"2048": 0.75, "4096": 0.25}}
