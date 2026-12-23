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
| Lancer une expérience | `python experiments/run.py experiments/configs/e1_budget.toml` | semaine 2 |
| Régénérer les figures | `python analysis/make_figures.py` | semaine 6 |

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

Remplacez A et B par vos noms.

| Bloc | Responsable | Relecture |
| --- | --- | --- |
| Simulateur Numba et tests des règles | A | B |
| Interface des agents, agent aléatoire, Flat MC | B | A |
| Flat UCB et politiques de rollout | B | A |
| UCT naïf, puis UCT avec nœuds de hasard | A | B |
| Lanceur d'expériences et enregistrement des résultats | B | A |
| Analyse statistique et figures | A | B |
| Rapport, README et soutenance | A et B | A et B |

## Méthode de travail

`main` reste toujours fonctionnelle : tout passe par une branche courte et une pull request.

1. Créer une issue par tâche, avec un responsable et un jalon.
2. Ouvrir une branche depuis `main` : `feat/uct-chance`, `fix/fusion-double`.
3. Faire des commits petits et explicites, chacun depuis son propre compte.
4. Ouvrir une pull request qui ferme l'issue (`Closes #12`).
5. Fusionner quand les tests passent et que l'autre a approuvé.
6. Poser un tag, par exemple `v1.0-experiences`, sur le code qui produit les résultats finaux.

## Résultats

À compléter.
