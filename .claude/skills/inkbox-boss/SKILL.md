---
name: inkbox-boss
description: Concevoir et construire un combat de boss dans Inkbox (phases, attaques annoncées, esquives, riposte, essai). À lire avant de toucher au boss du toit ou d'en créer un autre.
---

# Les combats de boss

Théo veut que ce système resserve pour les prochains boss. Le premier : **« Le traître »**, le premier perso, sur le toit du parking, affronté avec le deuxième juste après la cinématique du duel.

Les phases 1 et 2 sont sur `main`, en ligne. La suite reste à faire (voir `REPRISE.md`).

## Concevoir avec Théo, avant de coder

1. Proposer le duel en **phases où le boss monte en puissance**, chaque phase avec son idée de jeu.
2. **Chaque attaque demande une réponse différente** (contrer, se décaler, quitter le sol, esquiver au dernier moment).
3. Discuter phase par phase, puis résumer tout le plan et la fin, et lui dire si c'est réalisable et ce qui est risqué.
4. Construire **une phase jouable à la fois** ; il la joue à la manette, on règle, puis la suivante.

## Ses règles

- **Tout s'annonce et tout s'esquive.** Un combat parfait se finit sans un dégât, mais c'est difficile.
- **Ce qui est dessiné au sol est exactement ce qui touche.** La direction se fige tôt (`FIGE_APRES`) : une ligne qui suit jusqu'au dernier moment « sert à rien ». Un rond ne bouge plus dès sa naissance.
- **L'indicateur d'esquive est seulement au-dessus du perso joué** (comme dans Spider-Man), avec le moment de l'esquive parfaite, grosses attaques comprises. C'est la règle de tout le jeu.
- **Une grosse esquive latérale** qui utilise les explosions, avec un petit ralenti si elle est au bon moment.
- **Pas de martelage gagnant.** On peut le frapper quand on veut (petits dégâts), mais il riposte visiblement (cercle de pics). Les vrais dégâts viennent quand il est à découvert, et ce moment doit se voir clairement, sans marqueur envahissant.
- **Un rythme** : il mélange corps à corps et attaques de loin, jamais que des grosses attaques ni toujours à distance. Des enchaînements vifs, qui suivent le joueur.
- **Des attaques spectaculaires** : grandes, qui traversent le toit, avec une préparation visible. Les attaques du boss sont des versions à lui, le perso jouable ne change pas.
- **On ne quitte pas l'arène** : murs invisibles et plafond. Le décor est assez dégagé, les voitures sont solides, on peut grimper dessus. Le lieu est éclairé.
- **R1 vise selon le regard** : le boss ou une voiture.
- Barre de vie en haut ; chaque phase arrive toujours au même niveau de vie ; à terre, on reprend au début de la phase.
- Rien ne glisse (les pieds du boss suivent sa marche).

## Ce que la phase 2 a appris

Ses retours en jouant, à appliquer d'emblée à la phase suivante et aux prochains boss :

- **Une phase plus avancée doit être nettement plus difficile.** La première version, trop facile, a été refusée : un balayage à petite portée s'esquive sans y penser.
- **Des attaques vives, en série, qui le suivent.** Une tentacule seule qui part tout droit, c'est lent : en envoyer plusieurs d'affilée, chacune revisant le joueur.
- **L'esquive a la forme de l'attaque** : un balayage s'esquive vers le haut.
- **Le boss ne glisse pas et ne se téléporte pas.** Ses déplacements se voient : il s'enfonce dans le sol et une traînée d'encre court jusqu'où il ressort.
- **Rien ne sort en l'air ni ne traîne** : les pics naissent au niveau du sol (vérifier aussi quand le boss est sur ses échasses), les ronds ne glissent pas pour suivre, pas de grande forme figée en l'air avant la première attaque.
- **Les murs invisibles se vérifient des deux côtés** : le boss est passé derrière les murets du haut et le joueur est tombé à l'étage d'en dessous, sans pouvoir remonter ni l'un ni l'autre.
- Piège déjà rencontré : un boss enfoncé sous le sol subit la dalle comme un mur et se fait éjecter vers le bord. Tant qu'il est hors d'atteinte (`hors`), il n'a ni collision ni sol : c'est son script qui le place. Il se replie vers le milieu, entre les voitures, et pas au plus loin.
- Piège déjà rencontré : boss exactement à la place du joueur, une division par une distance nulle donne `NaN` et casse le combat.

Règles de construction qui en sortent, pour tout boss :

- Un rond est fixé à sa naissance. Un danger au sol se pose à la hauteur du sol de l'arène, jamais à celle du boss.
- L'arène enferme aussi le boss, avec un sol. Il marche dans le sens où il regarde.
- Ne rien faire naître sous le joueur pendant sa vrille. Reprendre `parfaite` avant le dernier coup d'un enchaînement.
- Une attaque qui couvre tout le toit exige une esquive verticale.
- Pour les images : les effets continuent de vivre quand le corps du boss est caché.
- Vérifier « sans dégât » avec un robot qui court et vrille, et la difficulté avec des robots naïfs.

## Le code

| Rôle | Où |
| --- | --- |
| Commun : murs, vie, phases, dégâts, grâce, riposte | `src/simulation/boss/combat.ts` (`CombatDeBoss`, `DefinitionDeBoss`, `PhaseDeBoss`) |
| Commun : le boss comme adversaire (découvert, contré, frappé) | `src/simulation/boss/boss.ts` |
| Commun : les attaques au sol | `src/simulation/boss/dangers.ts` (`vague`, `pieux`, `ruee`, `cercle`, `arc`, `javelot`, `saisie`) |
| Commun : l'image | `src/affichage/boss/` (indicateurs au sol), `src/interface/barre-de-boss.ts` |
| Propre au boss : attaques, réglages en constantes en tête, `TRAITRE` | `src/persos/premier/simulation/boss.ts` |
| Propre au boss : son image | `src/persos/premier/affichage/boss.ts` et `formes/` |
| Ce que le héros sait faire | pouvoirs `eviteLesGrosses` et `retourner` ; `persos/deuxieme/simulation/combat/grande-esquive.ts` et `saisie.ts` |
| Ce qu'un coup reçu fait au héros | `src/simulation/mouvements/encaisser.ts`, gestes `sources-perso/encaisses.py` |
| Gestes ajoutés au deuxième perso | `sources-perso/deuxieme/construire_gestes_boss.py` → `persos/deuxieme/boss.glb` |
| Lancement | `partie.ts` : `donnerBoss`, puis `affronter()` après la scène ; `boss` dans la fiche du perso (`contrat.ts`) |
| Tests | `tests/boss.test.ts` |

**Écrire une attaque** : un générateur `function*` (`Script`). Chaque `yield` attend le pas suivant et reçoit sa durée. `combat.annoncer(jeu, {...}, long)` pose un danger au sol ; `boss.montrer(geste, place)` joue l'animation ; `boss.ouvert = true` le met à découvert. Une phase = `{ jusqua, script, riposte }`, et `ENVIES` dit ce qu'il préfère selon la distance. Le tirage est reproductible (`combat.tirage`), jamais `Math.random`.

**Un nouveau boss** : une `DefinitionDeBoss` (nom, vie, arène, départs, seuils, phases) et ses images dans le dossier du perso, plus `boss` dans sa fiche. Ne rien recopier de ce qui est commun. Ajouter ses tests : il garde le joueur dans l'arène, il punit celui qui ne bouge pas, et **un robot parfait ne prend aucun dégât**.

## Essayer sans refaire la cinématique

Pour une version d'essai seulement, sans le committer : dans `principal.ts`, départ sur le toit (`x: -148.5, y: 13.65, z: -79, cap: -90`), et une touche (2, et les deux sticks enfoncés à la manette) qui fait `boss.pv = pvMax * seuils[0]` pour aller à la phase 2. Sur AZERTY, prévoir aussi la touche ² et vérifier que la touche répond : « 2 » seul n'a pas marché chez lui. En test : la scène part en entrant sur le toit, puis Tab pour la passer.

## Le plan du Traître

1. **La lame** (validée : « vraiment génial ») : coups de lame au corps à corps (parables, sauf le grand), croissants qui traversent le toit, lignes de pics, grand dash, cercle de pics.
2. **Les tentacules** (en ligne, à valider) : fouets, balayages qui font le tour du toit, pics sous les pieds, lancers en rafale, tentacules qui jaillissent du sol en chaîne derrière le joueur, fuite en traînée d'encre, saisie retournée (on esquive le bras tendu, on l'attrape, l'explosion remonte jusqu'à lui), échasses à mi-phase avec des pics qui sortent du sol. Jamais plus de trois grosses attaques de suite.
3. **Transition** (`cinematique/mue/`, à valider par Théo) : au corps à corps, une explosion les sépare, il se replie dans un cocon d'encre et en sort dans sa forme complète.
4. **« Plus de retenue »** (la phase 3, 28 décembre). Les phases 1 et 2 vident sa barre, la mue joue, la barre repart pleine. Forme du territoire, lame à droite, tentacule à gauche.
   - L'encre couvre tout le toit sauf un **rond** (13, 10 puis 8 m ; `encre.ts`). Dedans, des tentacules agrippent poignets, jambes et taille (`formes/etreinte.ts`).
   - Il jette des **voitures, vite** ; renvoyées, elles lui coûtent cher.
   - Serré de près, il **rompt** : éclat d'encre, puis échasses ou retraite dans son encre d'où il frappe avant de ressortir dans son dos.
   - Au deuxième tiers : ciel noir, pluie d'encre, éclairs. Au dernier : **trois doubles** (`clone.ts`), seul l'éclair montre ses cheveux blancs ; trois touches.
   - Puis le **final**, une vraie cinématique où l'on appuie (`src/cinematique/final/` : `partition.ts` pour les places, gestes, plans et arrêts, `voitures.ts` pour les routes des voitures, `camera.ts` pour la prise unique) : ses tentacules arrachent trois voitures et les lancent, elle les renvoie (pied, poing, deux mains). Une seule fois ; raté, il reste 9 de vie et on finit à la main. Demandes de Théo : « comme une cinématique, mais juste faut qu'on appuie sur des touches », la petite touche du jeu (ni texte ni touche en grand), des tentacules qui lancent vraiment les voitures, rien de saccadé, elle se propulse d'une voiture à l'autre par ses explosions, et pour la mise en scène les scènes à touches de Spider-Man : une prise très fluide qui suit le perso, des angles forts, jamais de champ contre champ, on voit d'où partent les voitures, et il peut esquiver. Son retour : elle ne bouge en l'air que par ses explosions (chaque changement de route a son geste, son explosion et son élan au même instant : `jet` dans la partition), personne ne glisse au sol pour reprendre sa place, et un lancer doit se voir comme un lancer. Ses gestes : `sources-perso/deuxieme/coups_du_final.py` ; ceux du boss : `sources-perso/duel/animations_final.py` (`construire_final.py`).
   - Il s'enfuit en encre par la cage d'escalier (provisoire : la mèche blanche et sa voix sont pour la cinématique).
5. **À faire** : son avis sur tout ça ; un geste à elle pour le renvoi (aujourd'hui « Bond de rue » puis « Detonation »).

Aussi à reprendre plus tard : les animations du tir à distance (L2, touche A).
