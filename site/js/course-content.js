/**
 * Les textes des cours, un par méthode : c'est ici qu'on les corrige.
 * `text` reçoit les données de l'exemple et `bars`, qui dessine des scores de E1.
 */

const BOARD_AND_DEMO = `
  <div class="course-example">
    <div class="board-frame"><canvas class="board"></canvas></div>
    <div data-id="demo"></div>
  </div>`;

export const COURSES = [
  {
    key: "flat",
    name: "Flat MC",
    lead: "Pour choisir un coup, Flat MC essaie chaque direction un grand nombre de fois, puis garde celle qui rapporte le plus en moyenne.",
    text: ({ means, played, bars }) => `
      <h2>L'idée</h2>
      <p>Comment savoir si « gauche » est un bon coup ? L'agent n'a ni stratégie ni expérience. Il le teste : il joue gauche, puis il termine la partie <strong>au hasard</strong>, et il note les points gagnés. C'est une <strong>simulation</strong>.</p>
      <p>Une seule simulation ne veut rien dire, car tout dépend de la chance. Mais la moyenne d'une centaine de simulations donne une bonne idée de la valeur du coup.</p>

      <h2>Essaie sur une vraie grille</h2>
      ${BOARD_AND_DEMO}
      <p>Pendant la vraie partie, l'agent a trouvé ${means}. Il a donc joué <strong>${played}</strong>. Tes moyennes sont un peu différentes, car tes simulations ne sont pas les mêmes, mais à 100 parties, tu devrais presque toujours trouver le même coup.</p>

      <h2>L'algorithme</h2>
      <div class="course-columns">
        <ol>
          <li>Lister les directions possibles.</li>
          <li>Partager les N simulations également : avec N&nbsp;=&nbsp;400 et quatre directions, 100 chacune.</li>
          <li>Pour chaque simulation, jouer la direction, puis finir la partie au hasard et noter les points.</li>
          <li>Jouer la direction qui a la meilleure moyenne.</li>
        </ol>
        <pre><code>pour chaque direction possible a :
    total = 0
    répéter n fois :
        total += simulation(grille, a)
    moyenne[a] = total / n
jouer la direction de meilleure moyenne</code></pre>
      </div>
      <p>En formule, la valeur estimée d'une direction <var>a</var> est la moyenne des points <var>G</var> de ses <var>n</var> simulations :</p>
      <p class="formula"><var>Q</var>(<var>a</var>) = (<var>G</var><sub>1</sub> + <var>G</var><sub>2</sub> + … + <var>G</var><sub><var>n</var></sub>) / <var>n</var></p>

      <h2>Ce qui marche, ce qui manque</h2>
      <p>Plus il y a de simulations, plus la moyenne est précise, mais le progrès ralentit : pour diviser l'erreur par deux, il faut quatre fois plus de simulations. Voici le score moyen de Flat MC dans notre expérience E1 :</p>
      ${bars([["flat", 40], ["flat", 100], ["flat", 400]])}
      <ul>
        <li><strong>Il gaspille des simulations.</strong> Une direction clairement mauvaise en reçoit autant que les autres. Flat UCB corrige ce défaut.</li>
        <li><strong>Il ne regarde qu'un coup en avance.</strong> Tout ce qui suit est joué au hasard, alors qu'un bon joueur continuerait bien. Les agents UCT corrigent ce défaut avec un arbre.</li>
      </ul>`,
  },
  {
    key: "flat_ucb",
    name: "Flat UCB",
    lead: "Flat UCB fait les mêmes simulations que Flat MC, mais il les donne surtout aux directions prometteuses.",
    text: ({ bars }) => `
      <h2>L'idée</h2>
      <p>Imagine quatre machines à sous et 400 jetons. Tu ne sais pas laquelle paie le mieux. Si tu joues toujours celle qui a bien payé au début, tu passes peut-être à côté de la meilleure. Si tu les joues toutes autant, tu gaspilles des jetons sur les mauvaises.</p>
      <p>Il faut un équilibre entre <strong>exploiter</strong>, donc rejouer ce qui marche, et <strong>explorer</strong>, donc vérifier ce qu'on connaît mal. Ici, les machines sont les directions et les jetons sont les simulations.</p>

      <h2>Essaie sur une vraie grille</h2>
      <p>La prochaine simulation va toujours à la direction qui a la barre la plus longue. Essaie ensuite c = 0 : sans bonus, l'agent peut s'accrocher à une direction qui a seulement eu de la chance.</p>
      ${BOARD_AND_DEMO}

      <h2>L'algorithme</h2>
      <p>Avant chaque simulation, chaque direction <var>a</var> reçoit une note, et la meilleure note gagne :</p>
      <p class="formula">note(<var>a</var>) = <var>Q</var>(<var>a</var>) + <var>c</var> × √( ln <var>N</var> / <var>n</var>(<var>a</var>) )</p>
      <div class="course-columns">
        <ul>
          <li><var>Q</var>(<var>a</var>) est la moyenne de la direction, ramenée entre 0 et 1 à l'aide du plus petit et du plus grand score vus.</li>
          <li><var>n</var>(<var>a</var>) est son nombre de simulations, et <var>N</var> le total. Moins une direction est essayée, plus son bonus est grand.</li>
          <li><var>c</var> règle la part d'exploration. Le projet utilise c&nbsp;=&nbsp;1.</li>
        </ul>
        <pre><code>essayer chaque direction une fois
répéter jusqu'à N simulations :
    a = direction de meilleure note
    points = simulation(grille, a)
    mettre à jour la moyenne et n(a)
jouer la direction la plus simulée</code></pre>
      </div>
      <p>À la fin, l'agent joue la direction <strong>la plus simulée</strong>. C'est plus sûr que la meilleure moyenne, qui peut venir de quelques parties chanceuses.</p>

      <h2>Ce qui marche, ce qui manque</h2>
      ${bars([["flat", 400], ["flat_ucb", 400]])}
      <ul>
        <li><strong>Il concentre ses efforts</strong> sur les coups qui comptent, au lieu de tout partager également.</li>
        <li><strong>Mais au 2048, cela ne change presque rien.</strong> Nos tests ne détectent aucune différence avec Flat MC. Avec quatre directions au plus, chacune reçoit déjà beaucoup de simulations.</li>
        <li><strong>Il ne regarde toujours qu'un coup en avance.</strong> C'est ce que change UCT.</li>
      </ul>`,
  },
  {
    key: "uct_naive",
    name: "UCT naïf",
    lead: "UCT naïf applique la règle UCB à chaque coup, et plus seulement au premier. Il construit ainsi un arbre qui regarde loin devant.",
    text: ({ bars }) => `
      <h2>L'idée</h2>
      <p>Les agents Flat choisissent bien le premier coup, puis jouent n'importe comment. UCT garde en mémoire les grilles qu'il rencontre, sous la forme d'un <strong>arbre</strong>. La racine est la grille actuelle, chaque branche est un coup, et chaque feuille est la dernière grille explorée.</p>
      <p>Cette méthode s'appelle la recherche arborescente Monte Carlo, ou MCTS. UCT est sa version la plus connue : elle choisit les branches avec UCB.</p>

      <h2>Fais pousser l'arbre</h2>
      <p>On part de la même grille que dans les deux premiers cours. Chaque point de l'arbre est une grille, et une branche épaisse a été souvent visitée.</p>
      <div data-id="demo"></div>

      <h2>L'algorithme</h2>
      <p>Chaque simulation passe par quatre phases :</p>
      <ol>
        <li><strong>Sélection.</strong> Descendre dans l'arbre en suivant à chaque étage la meilleure note UCB.</li>
        <li><strong>Expansion.</strong> Essayer un nouveau coup, et ajouter la grille obtenue à l'arbre.</li>
        <li><strong>Simulation.</strong> Terminer la partie au hasard depuis cette grille.</li>
        <li><strong>Remontée.</strong> Ajouter le score à toutes les grilles du chemin, jusqu'à la racine.</li>
      </ol>
      <p>Après 400 simulations, l'agent joue la branche la plus visitée au départ de la racine.</p>

      <h2>Pourquoi « naïf » ?</h2>
      <p>Au 2048, une tuile apparaît au hasard après chaque coup. UCT naïf en tire une seule, puis la garde pour toujours : dans son arbre, « haut » mène toujours à la même grille. Il prépare donc ses coups comme s'il <strong>connaissait la prochaine tuile</strong>, alors qu'il l'a inventée.</p>
      ${bars([["flat", 400], ["uct_naive", 400]])}
      <p>Le résultat est net : malgré son arbre, il fait moins bien que Flat MC, qui ne regarde qu'un coup en avance. Prévoir loin ne sert à rien si l'avenir imaginé est faux. UCT nœuds de hasard corrige cette erreur.</p>`,
  },
  {
    key: "uct_chance",
    name: "UCT nœuds de hasard",
    lead: "C'est l'agent principal du projet. Il a le même arbre qu'UCT naïf, mais il sait que la prochaine tuile est inconnue.",
    text: ({ bars, corner }) => `
      <h2>L'idée</h2>
      <p>Au 2048, deux joueurs se relaient : toi, qui choisis une direction, et le hasard, qui place une tuile. L'arbre doit donc avoir deux sortes d'étages :</p>
      <ul>
        <li>les <strong>nœuds de décision</strong>, où l'agent choisit un coup avec UCB ;</li>
        <li>les <strong>nœuds de hasard</strong>, où une tuile est tirée au sort : un 2 neuf fois sur dix, un 4 une fois sur dix.</li>
      </ul>
      <p>Dans l'onglet Comprendre, ce sont les bourgeons colorés de son petit arbre.</p>

      <h2>Vois la différence</h2>
      ${BOARD_AND_DEMO}
      <p>La valeur d'un coup devient la moyenne sur toutes les tuiles rencontrées. Un coup qui n'est bon qu'avec une tuile chanceuse n'est plus surestimé.</p>

      <h2>L'algorithme</h2>
      <div class="course-columns">
        <ol>
          <li><strong>Sélection.</strong> Choisir un coup avec UCB, puis tirer une tuile. Si cette grille est déjà connue, continuer depuis elle.</li>
          <li><strong>Expansion.</strong> S'arrêter à la première grille nouvelle et l'ajouter à l'arbre.</li>
          <li><strong>Simulation</strong> et <strong>remontée</strong>, comme UCT naïf.</li>
        </ol>
        <pre><code>grille = racine
répéter :
    a = coup nouveau, sinon meilleure note
    tuile = tirage au sort
    grille = résultat de a et de la tuile
    si la grille est nouvelle : arrêter
finir la partie au hasard
ajouter le score à tout le chemin</code></pre>
      </div>

      <h2>Ce qui marche, ce qui manque</h2>
      ${bars([["uct_chance", 400], ["flat_ucb", 400], ["flat", 400], ["uct_naive", 400]])}
      <ul>
        <li><strong>C'est le meilleur agent à nombre de simulations égal.</strong> Il bat nettement UCT naïf, et un peu Flat MC.</li>
        <li><strong>Son arbre s'élargit vite.</strong> Avec 10 cases vides, un seul coup peut mener à 20 grilles. Il voit donc moins loin qu'UCT naïf avec le même nombre de simulations.</li>
        <li><strong>Il est plus lent.</strong> À temps égal, nos tests ne détectent plus de différence avec Flat MC.</li>
        <li><strong>Il peut encore progresser.</strong> Avec des simulations qui gardent les grosses tuiles dans un coin, il atteint ${corner} points.</li>
      </ul>`,
  },
];

/** Les méthodes qui ont un cours. */
export const hasCourse = (key) => COURSES.some((course) => course.key === key);
