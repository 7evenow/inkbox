# Les cinématiques

Des scènes jouées par le jeu lui-même, pas des vidéos. La première : le premier perso attend au bout du pont, à l'entrée de la ville. En jouant le deuxième, on s'approche et on presse F (△ ou Y à la manette). Ils marchent dans la rue en parlant, puis s'assoient au bord d'un toit. Elle dure 1 min 23, et la touche du menu (Start, Tab) la passe.

| Fichier | Ce qu'il fait |
| --- | --- |
| `balade.ts` | le scénario : les répliques, les gestes, les places, les plans de caméra, les lampes |
| `cinematique.ts` | joue le scénario : les deux acteurs, la caméra, les sous-titres, les pas |
| `acteur.ts` | quelqu'un qui joue : son animation, un geste par-dessus, la tête qui se tourne |
| `poches.ts` | les mains qui restent dans les poches du jean, debout et en marchant |
| `appuis.ts` | les pieds qui tiennent au sol : un pied posé ne bouge plus, la jambe se plie pour le suivre |
| `rendez-vous.ts` | celui qui attend, et quand on peut lui parler |
| `habillage.ts` | les bandes noires, les sous-titres, le noir (leur style est à la fin de `interface/style.css`) |
| `gestes.glb` | ses animations |

## La mue

À la fin de la seconde phase du boss, la mue se joue sur le toit (`mue/partition.ts`). Elle est écrite comme le duel et jouée par le même lecteur (`duel/duel.ts`, à qui on passe la partition). Elle ne touche pas au décor : la casse du duel reste. Il n'y a pas encore de troisième phase : après la scène, le combat s'arrête.

Demandes de Théo (28 décembre) : ses bras et ses tentacules sont ceux qui existent, on peut leur créer des mouvements, et rien ne doit rentrer dans le corps.

- **Ses gestes** : ceux du premier perso (`Tentacules poussent`, `Garde tentacules`, `Lame pousse`, `Garde lame`) et trois à la scène (`Mue vacille`, `Mue plie`, `Mue couve`, dans `sources-perso/duel/animations_mue.py`, tirés des siens).
- **Ses tentacules** suivent le nom du geste : leur chorégraphie est dans `persos/premier/affichage/formes/gestes.ts`. Un geste sans ligne là garde la garde.
- **Le cocon** (`formes/cocon.ts`, `nuanceurs/cocon*`) est une seule peau d'encre : elle monte en langues, se ferme en goutte, se fend à chaque battement, puis s'ouvre en pans.
- **La fin** amène le rond de la troisième phase (idée choisie par Théo : « le cercle tracé », sans qu'il « tourne de manière chelou »). Il pivote d'un seul tour, bas, la pointe de la lame au sol (`Mue trace`), le trait court au loin, puis l'encre déborde et noie le toit dehors (`formes/cercle.ts`, signal `cercle`). Le rond a la place, la taille et l'encre de celui du combat (13 m autour de `TOIT.x`, `TOIT.z + 1,5`), et noie le même sol, toute la dalle jusqu'aux parapets : si l'un change, l'autre aussi.

## Le final du boss (`final/`)

Une cinématique où l'on appuie : même moteur que les autres. `PORTES` dit quand la scène ralentit et attend la touche, et quelle partition se joue si on la manque (`manquee`). `voitures.ts` donne la route de chaque voiture, les deux moitiés de celle qu'il tranche, et commande les tentacules (signal `porte`). `camera.ts` filme tout d'une seule prise : des clés accrochées à elle, à lui ou à une voiture (la partition n'a pas de plans, `Supplement.filmer` passe devant). Une nouvelle clé se vérifie de face à face : la caméra ne doit traverser ni voiture ni corps entre deux clés. Dans `CHEMINS`, `lisse`, `tangage` et `roulis` la font voler et basculer. Gestes : `sources-perso/duel/animations_final.py`, puis `construire_final.py` et `npm run alleger-gestes`.

## Ce qu'il faut savoir

- **Qui joue** est dit ailleurs : `RENDEZ_VOUS` dans `persos/tous.ts`. Ici on ne connaît que `lui` (celui qui attend) et `elle`. Comment construire leur corps : `figurant` dans leur fiche.
- **Pendant la scène, le jeu attend** (`Partie.jouerLaScene`) : le perso joué est caché, la rue continue de vivre (`Rue.animer`), et rien ne touche au jeu. Après, il reprend là où il était.
- **Tout se lit dans le temps de la scène** : `placer(t)` dit où ils sont, sans rien retenir. `tests/cinematique.test.ts` vérifie que personne ne saute, que les répliques et les gestes ne se couvrent pas, et joue la scène en entier.
- **Les pieds ne glissent pas** : la marche avance avec le chemin parcouru, à la vitesse écrite dans l'animation, et `appuis.ts` retient ce qui reste. On change de cap en marchant, jamais en pivotant sur place (Théo, 28 décembre : un demi-tour bras tendu, « c'est pas très naturel »).
- **Le premier a les mains dans les poches de son jean** (sa demande du 28 décembre), pas devant le ventre. `poches.ts` tient ses poignets au bord des poches, hanches comprises, et rentre ses mains : une pose seule laissait le poing ressortir au fil du pas. Un geste ne sort que les mains qu'il prend (`main` dans `GESTES`).
- **Assis**, ce sont les hanches qu'on pose sur le rebord, mesurées sur la pose (`REBORD`, `ASSIS_EN`).
- **Les animations** : `sources-perso/cine/animations_cine.py`, avec le moteur de poses de `sources-perso/`. Les refaire : `cd sources-perso/cine && python3 construire_cine.py /tmp/cine`, puis `npm run alleger-gestes -- /tmp/cine/cine.glb src/cinematique/gestes.glb`.
- Pas de voix ni de musique : seulement la pluie, la ville et leurs pas.

## La deuxième : avant le combat, sur le toit du parking

Le premier perso a trahi leur bande, le deuxième vient le chercher. Ils se parlent, puis se battent, comme avant un combat de boss : une minute, et un carton « Le traître ». N'importe lequel des deux persos la lance : il suffit d'entrer dans la boîte au-dessus du toit du parking (ses bords, jusqu'à 15 m de haut), même en plein vol, sans rien presser (`Arrivee`, dans `duel/defi.ts`). Une fois le traître battu, elle ne part plus toute seule jusqu'au rechargement de la page. Pour la rejouer : s'arrêter près du milieu du toit et presser F (△ ou Y).

| Fichier | Ce qu'il fait |
| --- | --- |
| `duel/partition.ts` | la partition : où chacun est, ce qu'il joue et dit, les coups, les effets, la casse, les ralentis, les plans |
| `duel/duel.ts` | joue la partition |
| `duel/decor.ts` | les voitures garées et la cage d’escalier, là même hors de la scène ; la camionnette plie, la cage vole, et ça reste cassé après la scène (rejouer la scène remet tout à neuf) |
| `../ville/grand-quartier/toit-du-parking.ts` | qui est garé où, les places peintes, et de quoi s’y cogner |
| `duel/defi.ts` | où l'on peut la lancer, et les mouvements qu'elle charge |
| `duel/gestes.glb` | ses animations : `sources-perso/duel/animations_duel.py` |
| `scene.ts` | ce qu'une cinématique doit à la partie, commun aux deux |

- **Leurs pouvoirs** sont dans leurs dossiers (`affichage/cinema.ts` de chacun), avec les effets du combat : la scène leur dit seulement `forme`, `explosion`, `trainee`… (`affichage/scene-effets.ts`). Rien n'est inventé pour elle.
- **Son encre liquide** (`persos/premier/affichage/`) : `coulees.ts`, les giclées et les filets qui coulent de ses mains (`gicler`, `verser`, et `paroi` pour ne pas traverser une tôle) ; `nappes.ts`, les flaques et les traînées au sol (`etaler`, `glisser`). Faites pour resservir en combat.
- **Elle se monte d'avance**, un morceau par image (`Duel.monter`), puis ses nuanceurs se compilent sans arrêter l'image (`Rendu.preparer`) : à la touche, plus rien à fabriquer. Sans ça, l'image s'arrêtait une demi-seconde à l'appui, et encore à l'arrivée du deuxième.
- **Tout passe par le temps de l'action.** Au ralenti (`RALENTIS`), les animations, les effets et les débris ralentissent ensemble. `sauter(t)` rejoue la scène jusque-là sans rien dessiner, pour la regarder image par image.
- **Pour changer un moment** : sa ligne dans `CHEMINS` (la place), `JEUX` (l'animation), `SIGNAUX` (l'effet) et `PLANS` (la caméra), au même temps.
- **Les animations** se refont avec `cd sources-perso/duel && python3 construire_duel.py /tmp/duel`, puis `npm run alleger-gestes -- /tmp/duel/duel.glb src/cinematique/duel/gestes.glb`. Les coups reçus viennent de `affichage/mannequin.glb`.
- Les répliques sont écrites par Claude, pas encore validées.
