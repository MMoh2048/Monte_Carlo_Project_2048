# Agents Monte Carlo pour 2048

Comparaison, à budget de calcul égal, de plusieurs agents Monte Carlo sur le jeu 2048 :
aléatoire, Flat MC, Flat UCB, UCT naïf et UCT avec nœuds de hasard.

**État :** squelette. Les fonctions à écrire lèvent `NotImplementedError`.

## Installation

Python 3.11 ou plus récent. Sous Windows (PowerShell) :

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev,analysis]"
```

Sous Linux ou macOS, l'activation devient `source .venv/bin/activate`.

## Commandes

| Action | Commande | Disponible |
| --- | --- | --- |
| Tests | `pytest` | oui |
| Style | `ruff check .` | oui |
| Lancer une expérience | `python experiments/run.py experiments/configs/e1_budget.toml` | oui |
| Régénérer les figures | `python analysis/make_figures.py` | soon |
| Site web pour observer les agents | | soon |

À temps égal (E4), le nombre de simulations dépend de la vitesse de la machine : une même graine
ne redonne pas exactement la même partie. E1, E2 et E3 sont reproductibles.

## Structure

```
├── src/mc2048/
│   ├── game.py            règles et simulateur Numba
│   ├── rollouts.py        politiques de simulation
│   └── agents/            random, flat, flat_ucb, uct_naive, uct_chance
├── experiments/           lanceur et configurations E1 à E4
├── results/               CSV des parties (versionnés)
├── analysis/              statistiques et figures
├── tests/
├── report/
└── .github/               tests automatiques, modèles d'issue et de pull request
```

## Répartition


| Bloc | Responsable | Relecture |
| --- | --- | --- |
| Simulateur Numba et tests des règles | Mohammed | Talha |
| Interface des agents, agent aléatoire, Flat MC | Talha | Mohammed |
| Flat UCB et politiques de rollout | Talha | Mohammed |
| UCT naïf, puis UCT avec nœuds de hasard | Mohammed | Talha |
| Lanceur d'expériences et enregistrement des résultats | Talha | Mohammed |
| Analyse statistique et figures | Mohammed | Talha |
| Rapport, README et soutenance | Mohammed et Talha | Mohammed et Talha |



## Résultats

À compléter.
