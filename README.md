# Agents Monte Carlo pour 2048

**Site web : https://mmoh2048.github.io/Monte_Carlo_Project_2048/**

Comparaison, à budget de calcul égal, de plusieurs agents Monte Carlo sur le jeu 2048 :
aléatoire, Flat MC, Flat UCB, UCT naïf et UCT avec nœuds de hasard.

**État :** les cinq agents sont codés et testés. Les expériences E1 à E4 sont terminées.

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
| Régénérer les figures | `python analysis/make_figures.py` | oui |
| Régénérer les tests statistiques | `python analysis/run_tests.py` | oui |
| Ouvrir le site web sur son PC (http://localhost:8048) | `python site/serve.py` | oui |
| Enregistrer les parties du site | `python experiments/record.py --n-games 20 --workers 4` | oui |
| Comparer les méthodes pour le site | `python experiments/compare.py --workers 4` | oui |
| Mettre à jour les résultats du site | `python analysis/export_site.py` | oui |

À temps égal (E4), le nombre de simulations dépend de la vitesse de la machine : une même graine
ne redonne pas exactement la même partie. E1, E2 et E3 sont reproductibles.

## Structure

```
├── src/mc2048/
│   ├── game.py            règles et simulateur Numba
│   ├── rollouts.py        politiques de simulation
│   └── agents/            random, flat, flat_ucb, uct_naive, uct_chance
├── experiments/           lanceur, configurations E1 à E4 et parties du site
├── results/               CSV des parties (versionnés)
├── analysis/              statistiques et figures
├── site/                  site web pour observer les agents
├── tests/
├── report/                figures et tests statistiques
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
| README | Mohammed et Talha | Mohammed et Talha |



## Résultats

Les scores sont des moyennes. Les comparaisons utilisent le test de Mann-Whitney avec la correction
de Holm. Tous les tests sont dans [report/tests.md](report/tests.md).

### E1. Quel agent est le meilleur, à nombre de simulations égal ?

260 parties par réglage, rollout uniforme, c = 1. N est le nombre de simulations par coup.

| Agent | N = 40 | N = 100 | N = 400 | 2048 atteint (N = 400) | 4096 atteint (N = 400) |
| --- | --- | --- | --- | --- | --- |
| Flat MC | 17 081 | 24 249 | 35 922 | 83 % | 19 % |
| Flat UCB | 16 504 | 23 648 | 36 235 | 82 % | 20 % |
| UCT naïf | 14 980 | 19 698 | 26 727 | 66 % | 4 % |
| UCT avec nœuds de hasard | 17 304 | 25 579 | **40 469** | 88 % | 29 % |

L'agent aléatoire obtient 1 108 points.

![Scores de E1](report/figures/e1_scores.png)

À N = 400 :

- UCT avec nœuds de hasard bat Flat MC (p = 0,002), mais l'écart est modeste : il gagne 58 % des duels.
- UCT avec nœuds de hasard bat nettement UCT naïf (p < 0,001) : ignorer le hasard des tuiles coûte cher.
- Aucune différence n'est détectée entre Flat UCB et Flat MC.

### E2. Quelle constante d'exploration c ?

100 parties par valeur, UCT avec nœuds de hasard, N = 400.

| c | 0 | 0,1 | 0,3 | 1 | 1,4 |
| --- | --- | --- | --- | --- | --- |
| Score | 8 885 | 27 095 | 39 640 | **40 381** | 36 660 |

Nous retenons c = 1. Aucune différence n'est détectée entre 0,3, 1 et 1,4.

![Scores de E2](report/figures/e2_scores.png)

### E3. Quel rollout ?

260 parties par réglage, N = 400, ε = 0,1 pour les rollouts glouton et coin.

| Agent | Uniforme | Glouton | Coin |
| --- | --- | --- | --- |
| Flat MC | 35 922 | **39 315** | 30 592 |
| UCT avec nœuds de hasard | 40 469 | 42 625 | **51 193** |

Le meilleur rollout dépend de l'agent : le coin est le meilleur pour UCT et le moins bon pour Flat MC.

![Scores de E3](report/figures/e3_scores.png)

### E4. Quel agent est le meilleur, à durée égale ?

20 ms par coup, 260 parties par agent, c = 1. Chaque agent joue avec le rollout choisi d'après E3.

| Agent | Rollout | Score | 2048 atteint | 4096 atteint |
| --- | --- | --- | --- | --- |
| Flat MC | uniforme | 38 070 | 87 % | 22 % |
| Flat UCB | uniforme | 36 954 | 85 % | 20 % |
| UCT naïf | coin | 25 943 | 55 % | 9 % |
| UCT avec nœuds de hasard | coin | **40 011** | 83 % | 30 % |

![Scores de E4](report/figures/e4_scores.png)

- Aucune différence n'est détectée entre UCT avec nœuds de hasard et Flat MC (p = 0,81) : à durée
  égale, l'avantage de l'arbre vu en E1 n'apparaît plus. Une simulation d'UCT coûte plus cher, donc
  il en fait moins en 20 ms.
- UCT avec nœuds de hasard bat toujours nettement UCT naïf (p < 0,001).
- Aucune différence n'est détectée entre Flat UCB et Flat MC (p = 0,81).

### Limites

- c a été réglé pour UCT avec nœuds de hasard seulement, puis repris pour Flat UCB et UCT naïf.
- E3 ne teste que Flat MC et UCT avec nœuds de hasard. Pour E4, le rollout de Flat UCB est choisi
  comme celui de Flat MC, et celui d'UCT naïf comme celui de l'autre UCT.
- Les conclusions de E3 valent pour ε = 0,1, et celles de E4 pour 20 ms par coup sur une seule machine.
