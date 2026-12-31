/**
 * Les questions et les réponses de la FAQ, par sujet : c'est ici qu'on les corrige.
 * Une réponse est une liste de paragraphes, qui peuvent contenir des liens vers les onglets.
 */

export const TOPICS = [
  {
    key: "agents",
    name: "Les agents",
    questions: [
      ["Y a-t-il un LLM derrière les agents ?", [
        "Non. Il n'y a ni LLM, ni réseau de neurones, ni entraînement.",
        "Avant chaque coup, l'agent simule des centaines de fins de partie, puis il choisit la direction qui donne les meilleurs résultats. C'est du calcul et des statistiques. Seul l'agent aléatoire ne calcule rien.",
      ]],
      ["Qu'est-ce que la méthode de Monte Carlo ?", [
        "Estimer un résultat en faisant beaucoup d'essais au hasard, puis en regardant la moyenne.",
        "Par exemple, pour savoir si « gauche » est un bon coup, l'agent le joue, puis termine la partie au hasard, encore et encore. Si le score moyen est élevé, le coup est bon. Le nom vient du casino de Monte-Carlo.",
      ]],
      ["Quelle est la différence entre les agents ?", [
        "Aléatoire joue au hasard. Flat MC partage ses simulations également entre les directions. Flat UCB en donne plus aux directions prometteuses.",
        "Les deux agents UCT construisent un arbre pour regarder plusieurs coups en avance. UCT nœuds de hasard distingue en plus les tuiles qui peuvent apparaître.",
        "L'onglet <a href=\"#comprendre\">Comprendre</a> les compare sur la même grille.",
      ]],
      ["Que veulent dire « uniforme », « glouton » et « coin » ?", [
        "C'est la façon de jouer pendant les simulations, qu'on appelle le rollout. Uniforme choisit au hasard. Glouton prend le coup qui rapporte le plus de points tout de suite. Coin joue vers le bas, sinon à gauche, sinon à droite, et vers le haut en dernier recours : les grosses tuiles restent dans un coin.",
        "Glouton et coin jouent quand même au hasard une fois sur dix, pour que les simulations restent variées.",
      ]],
      ["Que veut dire N = 40, 100 ou 400 ?", [
        "C'est le nombre de simulations que l'agent fait avant chaque coup. Plus il y en a, plus son estimation est précise, et plus il est lent.",
        "Sans précision, les agents du site en font 400.",
      ]],
      ["Les agents apprennent-ils de leurs parties ?", [
        "Non. À chaque coup, l'agent repart de zéro : il ne se souvient ni de ses parties précédentes, ni de ses erreurs.",
      ]],
      ["Les agents connaissent-ils la prochaine tuile ?", [
        "Non. Ils connaissent les règles, donc les tuiles possibles et leurs probabilités, mais pas celle qui va vraiment apparaître. Comme toi.",
      ]],
      ["Quel est le meilleur agent ?", [
        "Avec 400 simulations par coup, c'est UCT nœuds de hasard avec le rollout coin : 51 193 points en moyenne sur 260 parties.",
        "Mais il est aussi plus lent. Quand chaque agent a 20 millisecondes par coup, on ne détecte plus de différence entre lui et Flat MC. L'onglet <a href=\"#resultats\">Résultats</a> donne les détails.",
      ]],
    ],
  },
  {
    key: "jeu",
    name: "Le jeu 2048",
    questions: [
      ["Quelles sont les règles du 2048 ?", [
        "Le jeu se joue sur une grille de 4 cases sur 4. À chaque coup, tu choisis une direction et toutes les tuiles glissent de ce côté.",
        "Quand deux tuiles identiques se rencontrent en glissant, elles fusionnent : 2 et 2 donnent 4, 4 et 4 donnent 8, et ainsi de suite. Une nouvelle tuile apparaît ensuite sur une case vide.",
        "La partie se termine quand plus aucun coup n'est possible. Tu peux essayer dans l'onglet <a href=\"#jouer/contre\">Jouer</a>.",
      ]],
      ["Comment compte-t-on les points ?", [
        "Chaque fusion rapporte la valeur de la tuile créée. Fusionner deux 64 rapporte 128 points.",
      ]],
      ["Quelles tuiles peuvent apparaître ?", [
        "Un 2 neuf fois sur dix, un 4 une fois sur dix, toujours sur une case vide tirée au sort.",
      ]],
      ["La partie s'arrête-t-elle à 2048 ?", [
        "Non. Le but d'origine est d'atteindre 2048, mais on peut continuer. Ici, les agents jouent jusqu'à être bloqués. Les meilleurs atteignent souvent 4096, et leur record est 8192.",
      ]],
      ["Quelle stratégie suivre quand on débute ?", [
        "Garde ta plus grande tuile dans un coin, range les suivantes à côté par ordre décroissant, et évite la direction qui la ferait sortir du coin.",
        "Pour t'entraîner, <a href=\"#jouer/devine\">Devine le coup</a> explique pourquoi un coup est moins bon qu'un autre.",
      ]],
      ["Qui a créé le 2048 ?", [
        "Gabriele Cirulli, en 2014. Ce site est un projet indépendant.",
      ]],
    ],
  },
  {
    key: "site",
    name: "Le site",
    questions: [
      ["Les parties sont-elles jouées en direct ?", [
        "Non. Les agents ont joué leurs parties à l'avance, et le site les rejoue coup par coup. Rien n'est truqué : les agents ont pris ces décisions sans connaître la suite.",
        "Dans « Contre un agent », ta partie est en direct. Celle de l'agent est enregistrée, mais tes coups n'ont de toute façon aucun effet sur sa grille.",
      ]],
      ["Comment les parties montrées ont-elles été choisies ?", [
        "Ce sont les premières parties des expériences, sans tri sur le score. Dans Observer, une bonne partie, une partie médiane et une mauvaise sont signalées comme telles.",
        "Il y a une seule exception, le mode champion, qui rejoue exprès les trois meilleures.",
      ]],
      ["Pourquoi l'agent joue-t-il parfois un coup bizarre ?", [
        "Ses estimations viennent d'essais au hasard, donc elles ne sont pas parfaites. Quand deux coups se valent presque, il peut choisir celui qui te surprend.",
      ]],
      ["Dans « Devine le coup », d'où viennent les explications ?", [
        "Pas d'un LLM. Le site essaie ton coup et celui de l'agent, regarde ce qui peut arriver ensuite, et choisit une phrase écrite à l'avance.",
        "Ces raisons décrivent ce qu'on voit sur la grille. L'agent, lui, ne raisonne pas ainsi : il compare seulement les scores de ses simulations.",
      ]],
      ["Pourquoi le meilleur agent ne gagne-t-il pas toujours le tournoi ?", [
        "Un match se joue en quelques parties, et une seule partie de 2048 dépend beaucoup des tuiles qui apparaissent. Pour savoir qui est vraiment le meilleur, il faut des centaines de parties.",
        "C'est pour cela que le <a href=\"#arene/tournoi\">tournoi</a> affiche le vrai classement à la fin.",
      ]],
      ["Qui est le champion ?", [
        "Trois parties exceptionnelles d'UCT nœuds de hasard avec le rollout coin. À chaque défi, il en rejoue une, tirée au sort. Bonne chance au <a href=\"#jouer/champion\">mode champion</a>.",
      ]],
      ["Comment les agents ont-ils été comparés ?", [
        "Chaque réglage a joué 260 parties, ou 100 pour le choix de la constante d'exploration. Des tests statistiques vérifient ensuite si les écarts peuvent venir du hasard.",
      ]],
      ["Le code est-il disponible ?", [
        "Oui, <a href=\"https://github.com/MMoh2048/Monte_Carlo_Project_2048\">sur GitHub</a>. Le projet est écrit en Python et le site en JavaScript, sans framework.",
      ]],
      ["Qui a fait ce site ?", [
        "C'est un projet universitaire sur les méthodes de Monte Carlo.",
      ]],
    ],
  },
];
