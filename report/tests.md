# Tests statistiques

## E1. Agents, à N = 400

| A | B | Moyenne de A | Moyenne de B | Duels gagnés par A | p ajustée | Conclusion |
| --- | --- | --- | --- | --- | --- | --- |
| uct_chance | flat | 40 469 | 35 922 | 58 % | 0,002 | A meilleur |
| uct_chance | uct_naive | 40 469 | 26 727 | 77 % | < 0,001 | A meilleur |
| flat_ucb | flat | 36 235 | 35 922 | 49 % | 0,826 | pas de différence détectée |

## E2. Constante d'exploration c

| A | B | Moyenne de A | Moyenne de B | Duels gagnés par A | p ajustée | Conclusion |
| --- | --- | --- | --- | --- | --- | --- |
| c = 0 | c = 0,1 | 8 885 | 27 095 | 2 % | < 0,001 | B meilleur |
| c = 0 | c = 0,3 | 8 885 | 39 640 | 2 % | < 0,001 | B meilleur |
| c = 0 | c = 1 | 8 885 | 40 381 | 1 % | < 0,001 | B meilleur |
| c = 0 | c = 1,4 | 8 885 | 36 660 | 2 % | < 0,001 | B meilleur |
| c = 0,1 | c = 0,3 | 27 095 | 39 640 | 24 % | < 0,001 | B meilleur |
| c = 0,1 | c = 1 | 27 095 | 40 381 | 24 % | < 0,001 | B meilleur |
| c = 0,1 | c = 1,4 | 27 095 | 36 660 | 30 % | < 0,001 | B meilleur |
| c = 0,3 | c = 1 | 39 640 | 40 381 | 49 % | 0,831 | pas de différence détectée |
| c = 0,3 | c = 1,4 | 39 640 | 36 660 | 54 % | 0,762 | pas de différence détectée |
| c = 1 | c = 1,4 | 40 381 | 36 660 | 55 % | 0,762 | pas de différence détectée |

## E3. Politique de rollout

| A | B | Moyenne de A | Moyenne de B | Duels gagnés par A | p ajustée | Conclusion |
| --- | --- | --- | --- | --- | --- | --- |
| flat, corner | flat, greedy | 30 592 | 39 315 | 32 % | < 0,001 | B meilleur |
| flat, corner | flat, uniform | 30 592 | 35 922 | 36 % | < 0,001 | B meilleur |
| flat, greedy | flat, uniform | 39 315 | 35 922 | 56 % | 0,042 | A meilleur |
| uct_chance, corner | uct_chance, greedy | 51 193 | 42 625 | 60 % | < 0,001 | A meilleur |
| uct_chance, corner | uct_chance, uniform | 51 193 | 40 469 | 64 % | < 0,001 | A meilleur |
| uct_chance, greedy | uct_chance, uniform | 42 625 | 40 469 | 54 % | 0,093 | pas de différence détectée |

## E4. Agents, à durée par coup égale

| A | B | Moyenne de A | Moyenne de B | Duels gagnés par A | p ajustée | Conclusion |
| --- | --- | --- | --- | --- | --- | --- |
| uct_chance | flat | 40 011 | 38 070 | 51 % | 0,813 | pas de différence détectée |
| uct_chance | uct_naive | 40 011 | 25 943 | 74 % | < 0,001 | A meilleur |
| flat_ucb | flat | 36 954 | 38 070 | 48 % | 0,813 | pas de différence détectée |
