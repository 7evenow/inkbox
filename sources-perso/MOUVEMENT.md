# Comment un vrai corps bouge

27 décembre 2026. La même chose avec ses images : https://claude.ai/artifact/R13fDVizkhbcxjRU7xDTWQ (privé). La méthode qui s'en sert : la skill `inkbox-squelette`.

## En bref

Sur 249 vrais coups de poing mesurés (73 de karaté, 176 de boxe), le coude ne passe plus de 5 cm au-dessus de l’épaule que 3 fois, et jamais de plus de 7 cm. Chez notre deuxième perso, c’est le cas de 30 coups de bras sur 49.

- **Le coude reste bas.** Il part collé aux côtes et n’approche la hauteur de l’épaule qu’à la toute fin.
- **Le corps part avant le poing.** Les hanches d’abord, puis les épaules, puis le coude, puis le poing.
- **Le poids va vers la cible.** Le corps avance pendant le coup, un pied au moins reste au sol.
- **Un coup de pied commence par le genou.** Le genou monte plié, le pied se déplie ensuite.
- **Le buste compense.** Plus la jambe monte, plus le buste part à l’opposé.
- **On exagère après.** Le dessin animé agrandit un mouvement juste, il ne remplace pas la mécanique du corps.

## D’où viennent les chiffres

Les chiffres notés « mesuré » viennent de vraies personnes filmées avec des capteurs, puis calculés pour ce document. Les autres portent le lien de leur source.

| Mouvements réels | Contenu utilisé | Droits |
| --- | --- | --- |
| [Karaté, Szczęsna et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7813879/) | 73 coups de poing et 120 coups de pied, 6 ceintures noires sur les 37 athlètes du jeu | Libre (CC0) |
| [Université Carnegie Mellon, via gbionics](https://huggingface.co/datasets/gbionics/cmu-fbx) | 176 coups de boxe et de kata, 17 courses, virages, arrêts | Permis dans un produit, même vendu ; interdit de revendre les captures elles-mêmes |
| [Parkour, hhtools](https://huggingface.co/datasets/YaojieShen/hhtools_parkour_mocap) | 143 passages d’obstacles et saltos, 90 téléchargés | Libre (Apache 2.0) |
| [LAFAN1, Ubisoft](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) | Combats joués, poussées, chutes, sauts | Étude seulement, rien à reprendre dans le jeu |

Le manuel de boxe d’[Edwin Haislet (1940)](https://archive.org/stream/Boxing/Boxing_by_Edwin_Haislet_djvu.txt) a été lu pour la garde, les coups, les parades et une partie des déplacements. Les études sont citées à l’endroit où elles servent.

## Les limites de chaque articulation

Un genou et un coude ne plient que dans un sens. Les autres articulations tournent, mais peu. Amplitudes moyennes, en degrés ([table médicale du ministère australien des anciens combattants](https://clik.dva.gov.au/revocation-garp-4/medical-impairment/part-system-specific-assessment/chapter-3-impairment-spine-and-limbs/part-35-ranges-joint-movement/table-351-average-ranges-joint-movements)).

| Articulation | Plier ou lever devant | Vers l’arrière | Écarter | Ramener | Tourner |
| --- | --- | --- | --- | --- | --- |
| Épaule | 150 | 40 | 150 | 30 | 90 dehors, 40 dedans |
| Coude | 150 | 0 | 0 | 0 | 80 de chaque côté (avant-bras) |
| Poignet | 70 | 60 | 20 vers le pouce | 30 vers le petit doigt | 0 |
| Hanche | 100 | 30 | 40 | 20 | 50 dehors, 40 dedans |
| Genou | 150 | 0 | 0 | 0 | 0 |
| Cheville | 20 vers le haut | 40 vers le bas | 20 | 30 | 0 |
| Cou | 45 | 45 | 45 de côté | 45 de côté | 80 de chaque côté |
| Dos | 90 | 30 | 30 de côté | 30 de côté | 30 de chaque côté |

Ce sont des moyennes de patients ordinaires : un athlète souple dépasse nettement la hanche. Le dos ne tourne que de 30° par rapport au bassin, donc une grande rotation vient des hanches et des pieds.

## La garde et les appuis

Tout part d’une position où les pieds sont sous le corps, genoux souples, coudes contre les côtes et menton baissé.

- **Pieds** : écartés de la largeur des épaules, talon arrière légèrement levé ([Expert Boxing](https://expertboxing.com/the-perfect-boxing-stance)).
- **Poids** : environ moitié-moitié. Un pied trop chargé empêche de repartir.
- **Coudes** : devant les côtes basses, jamais écartés (Haislet, chapitre 1).
- **Mains** : l’avant à 20 à 25 cm devant l’épaule, l’arrière devant l’autre épaule.
- **Tête** : elle suit le buste, elle ne bouge pas toute seule (Haislet, chapitre 1).
- **Déplacement** : le pied du côté où l’on va glisse le premier, l’autre suit. Les pieds ne se croisent pas (Haislet, chapitre 4).
- **Appui d’un coup** : un côté du corps forme une ligne droite sur une jambe solide, l’autre côté pivote autour (Haislet, chapitre 3).

## Les coups de poing

Un vrai coup est une rotation du corps qui finit dans le poing. Le bras ne se déplie qu’au dernier moment, en un dixième de seconde environ.

### Le direct

Mesuré sur 73 coups de karaté sur bouclier. Temps comptés avant l’extension complète du bras.

| Moment | Ce que fait le corps |
| --- | --- |
| 350 à 200 ms avant | Hanches et épaules se retournent, coude 23 cm sous l’épaule, plié à fond |
| 175 ms avant | Les hanches atteignent leur vitesse maximale |
| 105 ms avant | Les épaules atteignent la leur |
| 55 ms avant | Le poing atteint la sienne, 8 m/s |
| Au bout | Coude encore 5 cm sous l’épaule, bras ouvert à 136° : jamais verrouillé |
| 100 ms après | Le bras est déjà revenu, coude 20 cm sous l’épaule |

- La tête avance de 26 cm et le pied avant de 31 cm.
- Le poids passe de 50 % à 66 % sur la jambe avant.
- Le corps descend de 3 à 4 cm. Il ne monte pas.
- Les épaules tournent d’environ 75° entre l’élan et le bout du coup.
- Des boxeurs élite atteignent 8,5 m/s au direct, jambe presque tendue (176°) ([étude 2024](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2024.1441470)).

### Le crochet

Le corps tourne d’abord et laisse le bras en retard, comme une corde qu’on tend. Le bras plié part ensuite d’un bloc (Haislet, chapitre 5).

- Mesuré sur 43 crochets : coude 25 cm sous l’épaule pendant l’élan, presque à sa hauteur juste après la vitesse maximale, jamais plus de 5 cm au-dessus.
- Le coude se lève donc pendant la frappe, pas pendant l’élan. Il monte pour la tête et reste bas pour le corps ([Expert Boxing](https://expertboxing.com/how-to-punch-harder)).
- Le pied et la hanche du côté qui frappe pivotent, le talon opposé se pose.
- C’est le coup le plus rapide : 11,2 m/s, contre 8,1 au direct et 10,2 à l’uppercut ([étude 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7739747/)).

### L’uppercut

La hanche tourne sous le coup, et le poing monte par devant. Mesuré sur 14 uppercuts :

- La main descend jusqu’à 39 cm sous l’épaule 130 ms avant le choc, puis remonte de 60 cm.
- Le coude reste 22 cm sous l’épaule jusqu’au choc, plié entre 91° et 101°.
- Le bassin ne monte que d’un centimètre : pas de saut ([Expert Boxing](https://expertboxing.com/how-to-throw-an-uppercut) en fait la faute n° 1).

### Fautes connues

- Coude écarté en « aile de poulet » avant l’extension ([Expert Boxing](https://expertboxing.com/how-do-you-punch-straight-with-the-back-hand)).
- Reculer la main avant de frapper : l’autre voit venir le coup.
- Pousser sur le pied et déséquilibrer le corps au lieu de le faire tourner (Haislet, chapitre 2).
- Laisser tomber la main qui ne frappe pas.

## Les coups de pied et de genou

Le genou monte plié, la hanche tourne, puis le pied se déplie. Mesuré sur 120 coups de pied de ceintures noires, durées comptées depuis le choc.

| Coup | Vitesse du pied | Le pied quitte le sol | Retour au sol | Buste au choc | Pied d’appui |
| --- | --- | --- | --- | --- | --- |
| De face | 8,7 m/s | 395 ms avant | 405 ms après | 20° en arrière | tourne de 50° |
| Circulaire bas | 12,4 m/s | 318 ms avant | 348 ms après | 17° en arrière, 17° de côté | tourne de 77° |
| Circulaire à la tête | 9,9 m/s | 328 ms avant | 532 ms après | 39° en arrière, 36° de côté | tourne de 123° |
| Retourné | 9,7 m/s | 285 ms avant | 665 ms après | 34° en arrière, 50° de côté | genou presque tendu |

- Le genou qui frappe se plie de 97 à 106° environ 200 ms avant le choc.
- Le genou d’appui reste plié de 13 à 47°. Il ne se verrouille pas.
- La main du même côté part vers le bas et l’arrière, pour équilibrer.
- Le retour est aussi long que l’aller, ou plus : le pied revient plié avant de se poser.
- Au retourné, les épaules et le regard tournent avant les hanches.
- Deux familles : les coups fouettés (circulaires), où la hanche, le genou puis le pied accélèrent l’un après l’autre, et les coups poussés (face, côté, arrière), où la hanche et le genou s’ouvrent ensemble ([revue 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10974023)).
- En boxe thaï, le tibia frappe avec le genou plus plié, et tout le corps monte de 30 à 45 cm vers la cible ([étude 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5571909)).

### Le coup de genou

- Un petit pas en avant, puis on pousse sur l’avant du pied d’appui. Les hanches avancent avec le genou : sans elles, le coup est vide ([Evolve](https://evolve-mma.com/blog/the-ultimate-guide-to-the-muay-thai-spear-knee/)).
- Le talon se ramène vers la fesse, la pointe du pied vers le bas.
- Sauté : on fléchit, on monte un genou, puis on échange les jambes en l’air. Le second genou frappe au sommet du saut, mains hautes ([Evolve University](https://evolve-university.com/blog/how-to-land-a-flying-knee-in-muay-thai/)).
- Mesuré sur un combat joué : l’échange des jambes prend environ 200 ms et le genou monte 27 cm au-dessus de la hanche.

## Esquiver, parer, encaisser

Une esquive déplace la tête en déplaçant le poids et en tournant le buste. Le cou ne fait presque rien.

- **Esquive de côté** : le poids passe sur une jambe, l’épaule opposée tourne vers l’avant, le genou plie un peu (Haislet, chapitre 6). Une bonne série d’esquives dessine un arc qui descend et remonte ([Expert Boxing](https://expertboxing.com/how-to-slip-punches)).
- **Passer dessous** : buste penché et genoux pliés en même temps, mains hautes (Haislet, chapitre 6).
- **Parer** : un petit geste sec du poignet. Le coude ne bouge pas (Haislet, chapitre 3).

### Encaisser

Pas de vrai coup reçu dans les données libres trouvées. Les poussées sont ce qui s’en approche le plus : 26 mesurées, avec des réactions très différentes d’une à l’autre.

- La zone touchée part la première. La tête reste sur place un instant, puis part à son tour et dépasse. Sur la poussée la plus nette : 14° de retard, puis 24° d’avance 300 ms plus tard.
- Un pied part presque aussitôt (33 ms), l’autre entre 130 et 330 ms.
- Le bassin descend de 12 à 18 cm et les genoux plient pour freiner.
- Il faut environ 1,5 seconde et 1 à 1,7 m pour se rétablir, bras écartés du corps.

## Courir, tourner, sauter, franchir

Le corps se penche dans le sens où il accélère : en avant pour partir, vers l’intérieur pour tourner, en arrière pour freiner.

| Mouvement | Mesures |
| --- | --- |
| Course (17 prises, 3 à 4 m/s) | Buste 6 à 9° en avant, rebond de 10 à 12 cm, cuisse 50 à 58° devant et 30° derrière, genou plié jusqu’à 120°, coudes pliés à 115-120° |
| Départ de course | Buste 25 à 33° en avant |
| Sprint | 80 à 100 ms au sol par pas, 110 à 130 ms en l’air, 4,4 à 5 pas par seconde ([étude](https://pmc.ncbi.nlm.nih.gov/articles/PMC8580521)) |
| Virage à 90° | 3 à 4 pas, ralentit de 3,7 à environ 2 m/s, corps penché jusqu’à 28° |
| Arrêt brusque | Une seconde pour passer de 4,6 à 0,4 m/s, bassin 28 cm plus bas |
| Saut en courant (22) | Genoux pliés à 81° 230 ms avant de décoller, buste 27° en avant, réception amortie en 170 ms, genoux à 85° |

- Dans un virage, on freine surtout sur l’avant-dernier pas, et le buste penche vers la sortie ([étude](https://pmc.ncbi.nlm.nih.gov/articles/PMC8363537)).
- Un saut s’ouvre dans l’ordre hanche, genou, cheville. Lancer les bras accentue ce décalage ([étude 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11368957)).
- Se recevoir sur l’avant du pied, ou en roulade, réduit la force du choc de 38 à 43 % ([Puddle et Maulder 2013, JSSM 12, p. 122](https://www.jssm.org)).

### Franchir un obstacle

- En courant à 5 m/s, un obstacle de 82 cm ne coûte que 0,3 à 0,8 m/s.
- Le buste plonge au-delà de l’horizontale (100 à 117°) et les jambes passent groupées dessous.
- Le premier pied se pose loin derrière l’obstacle et la course reprend aussitôt, sans pause.

### Les saltos

| Salto | En l’air | Rotation maximale | Genoux groupés | Réception |
| --- | --- | --- | --- | --- |
| Avant | 600 ms | 765° par seconde, au milieu | 119° | bassin à 52 cm, 180 ms après le contact |
| Arrière | 600 ms | 675° par seconde, au milieu | 127° | bassin à 61 cm, 180 ms après le contact |
| De côté | 583 ms | 411° par seconde, au début | 112° | bassin à 76 cm, 130 ms après le contact |

Le corps décolle presque droit, se groupe au milieu, s’ouvre avant de toucher, puis plie beaucoup. La vitesse de rotation n’est donc jamais régulière. Une seule prise par salto.

## Ce que le dessin animé ajoute

Le dessin animé change le temps et les tailles, pas l’ordre des mouvements : préparation longue, frappe très courte, retour long.

- **Le poing et le pied qui grossissent sont une vraie technique.** L’équipe de Guilty Gear étire les bras sur les coups de poing, allonge les jambes sur les coups de pied et agrandit ce qui est proche de la caméra ([Famitsu](https://www.famitsu.com/news/201508/27087024.html), [conférence de Motomura](https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf)). On les garde.
- **Des poses fortes, chacune tenue.** Cette équipe pose le personnage image par image, sans mouvement calculé entre les poses. L’animé dessine l’action à environ 12 images par seconde, et passe à 24 pour les moments rapides ([analyse](https://jbsiraudin.github.io/blog/demon-slayer-visual-grammar), [12 principes](https://anigamers.com/posts/12-principles-of-anime/)).
- **Une frappe tient souvent en une seule image**, avec un changement de pose brutal ([analyse](https://jbsiraudin.github.io/blog/demon-slayer-visual-grammar)).
- **Une traînée au plus**, sur le trajet naturel du poing, juste avant le choc ([Slynyrd](https://www.slynyrd.com/blog/2018/9/8/pixelblog-9-melee-attacks)).
- **Plus le coup est lourd, plus l’élan et l’arrêt au choc durent** ([80.lv](https://80.lv/articles/animating-guilty-gear-inspired-fighting-game-combo-in-maya/)). Trop d’élan donne une impression de retard dans un jeu.
- **Le mouvement dépasse avant de se poser** : une image trop loin, puis le retour.
- **Décider d’abord ce qui part en premier, et pourquoi** ([Animation Mentor](https://animationmentor.com/blog/animation-tips-tricks-what-makes-or-breaks-a-good-body-mechanics-shot/)).

## Les fautes trouvées dans nos gestes

L’impression qu’elle « lance les bras » s’explique : chez elle, tout le corps bouge en même temps que le poing. Mesures faites avec la même méthode sur ses 49 coups de bras, avant la retouche des trois premiers.

| Ce qu’on regarde | Vraies personnes | Deuxième perso | Premier perso |
| --- | --- | --- | --- |
| Avance des hanches sur le poing | 120 ms | 33 ms | 50 ms |
| Avance des épaules sur le poing | 50 ms | 17 ms | 33 ms |
| Coude pendant l’élan, par rapport à l’épaule | 5 à 9 cm dessous | 7 cm au-dessus | 2 cm au-dessus |
| Coups où le coude monte trop | 3 sur 249 | 30 sur 49 | 18 sur 53 |
| Bras au bout du coup | 136 à 138° | 159° | 170° |

- **Les plus touchés par le coude haut** : Relancée, Air massue, Glisse dessous, Plus vite que lui, Contre épaule, Feu d’artifice, Tornade, Contre poing.
- **Les hanches arrivent après le poing** dans 13 de ses 49 coups.
- **Dans Grand swing, Crochet lourd et Contre poing**, un pied est à 20 cm du sol au moment du choc, et le corps a fini d’avancer avant que le poing arrive.
- Un coup du haut vers le bas (massue, smash) lève vraiment le coude : ceux-là sont à juger un par un.
- Le premier perso a les mêmes défauts, moins marqués. Un bras plus tendu que dans la réalité peut rester : c’est une exagération qui se lit bien.

## Ce qui manque encore

- De vrais coups reçus. Une base japonaise en contient, mais elle demande un compte et interdit l’usage commercial ([eyesJapan](https://huggingface.co/datasets/eyesjapan/eyesjapan-mocap)).
- De vrais coups de coude, et plus d’un coup de genou sauté.
- Le crochet et l’uppercut sont mesurés sur peu de boxeurs, avec 30 images par seconde.
- Les sources se contredisent sur l’uppercut : Haislet redresse le corps, Expert Boxing garde le bassin bas. Les 14 uppercuts mesurés donnent raison au second.
