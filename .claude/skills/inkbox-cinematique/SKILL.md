---
name: inkbox-cinematique
description: Créer, animer, corriger et filmer une cinématique d'Inkbox. À lire avant toute scène jouée par le jeu (dialogue, mise en scène, plans de caméra, combat scénarisé).
---

# Faire une cinématique d'Inkbox

Une cinématique est **jouée en direct par le jeu** (persos, ville, pluie, caméra), jamais une vidéo. La vidéo sert seulement à la contrôler et à la montrer à Théo. La scène se passe avec la touche du menu (Start, Tab).

**Elle se regarde avec Théo dans l'éditeur** (`outils/editeur/`, page privée), pas en vidéo (29 décembre) : on lui dit que la scène y est, il dit ce qui ne va pas, et il fait lui-même les petites retouches. Un geste à finir autrement ou une animation neuve, c'est Claude qui les fait, à partir de la scène, du geste et du moment qu'il donne. Les contrôles à l'image avant de montrer restent. Une vidéo seulement s'il la demande.

## Les deux qui existent

Lire `src/cinematique/LISEZMOI.md`, puis le code de celle qui ressemble à la demande.

| | La balade (dialogue) | Le duel du toit (dialogue puis combat) |
| --- | --- | --- |
| Le texte et le temps | `src/cinematique/balade.ts` : `REPLIQUES`, `GESTES`, `PLANS`, `FONDUS`, `placer(t)` | `src/cinematique/duel/partition.ts` : `CHEMINS` (places), `JEUX` (animations), `SIGNAUX` (effets), `PLANS` (caméra), `RALENTIS` |
| Ce qui la joue | `cinematique.ts`, `acteur.ts`, `poches.ts`, `appuis.ts` | `duel/duel.ts`, `duel/decor.ts` (décor qui casse puis se répare) |
| Animations | `sources-perso/cine/` → `src/cinematique/gestes.glb` | `sources-perso/duel/` → `src/cinematique/duel/gestes.glb` |
| Se lance | en parlant à un perso (`rendez-vous.ts`, `RENDEZ_VOUS` dans `persos/tous.ts`) | à un endroit (`duel/defi.ts`) |

Les deux respectent `cinematique/scene.ts`. Pendant la scène, le jeu attend (`Partie.jouerLaScene`).

## La ligne directrice des scènes d'action (Théo, 29 décembre)

Validée sur le final de la phase 3, et à garder **pour toutes les cinématiques**. La référence qu'il a donnée : les scènes à touches de Marvel's Spider-Man Remastered (https://www.youtube.com/watch?v=DsZ4G7BP6JQ).

**Ce qu'il veut voir**

- **Une seule prise** qui suit le perso, très fluide. Jamais de champ contre champ dans une scène d'action (refusé deux fois). Dans un dialogue, il reste permis.
- **Une caméra inspirée** : derrière l'épaule pour montrer la menace, au ras du sol, sous ce qui passe, derrière ce qui est lancé, de flanc pour un freinage. L'horizon penche, le champ s'ouvre avec la vitesse (44 à 80 degrés) et se resserre à la fin (38).
- **Tout se déplace pour de vrai** : on voit d'où part chaque objet (un tentacule arrache la voiture de sa place), l'adversaire peut esquiver, et il reste là où il a esquivé (pas de glissade pour reprendre sa place).
- **Chaque mouvement a sa cause et son geste** : elle ne bouge en l'air que par ses explosions, et ça doit se voir ; un lancer doit se voir comme un lancer.
- **Des touches à appuyer, pas un décor de jeu** : petite touche comme dans le reste du jeu, jamais de grand texte. La scène ralentit et attend, la caméra continue de tourner autour, puis revient d'un coup.
- **Du rythme** : un court ralenti sur les gros coups, des secousses, un arrêt sur l'impact.
- La caméra plus calme qu'il a demandée après la scène de fuite ne vaut que pour celle-là.

## Les enchaînements : jamais de retour à la garde (Théo, 29 décembre)

Règle pour **toutes** les cinématiques, dès leur conception : dans un combo, chaque geste part d'où finit le précédent. Une animation de combat part de la garde et y revient ; jouées bout à bout, chacune marque un arrêt, et il trouve ça « dégueulasse ».

- Écrire les coups avec `enchainer(debut, fin, coups)` de `src/cinematique/duel/enchainement.ts` : on donne pour chacun son animation, sa durée, la part où il touche (`sources-perso/`, ou les `coups*.ts` du jeu) et **l'instant de la scène où il touche**. Il entre après la garde, sort avant le retour, et le corps garde son élan.
- Des coups reçus à la suite : `encaisser(fin, coups)`.
- Une esquive suivie d'un coup : la couper avant qu'elle se relève (`a`), et `enchaine: true` sur ce qui suit.
- Ne pas poser à la main deux `Jeu` de combat bout à bout avec leur animation entière.
- Finir un tour qu'une animation de jeu rebrousse (le salto du duel) : une retouche du perso entier (`corps`) dans `RETOUCHES`, sans toucher à l'animation de combat.
- Le passage d'un geste à l'autre se règle dans l'éditeur (bloc d'animation, « Lissage »), et se reporte dans `LISSAGES` de la partition.

**Comment c'est construit** (`src/cinematique/final/`)

- `camera.ts` : une liste de clés `{ t, oeil, vise, aussi?, champ, roulis? }`. `oeil` et `vise` sont `[ancre, est, haut, sud]`, l'ancre étant un perso ou un objet : la caméra le suit toute seule. Entre deux clés, une courbe lissée dans le temps, sans coupe. `aussi` tire la visée vers un second sujet pour garder les deux à l'image. La scène la branche par `Supplement.filmer`, qui passe devant les `PLANS`. Les clés sont écrites dans le fichier : pour une autre scène, reprendre la classe en lui passant ses clés.
- `partition.ts` : dans `CHEMINS`, `courbe: 'lisse'`, `bosse`, `tangage` et `roulis` font voler et basculer. `jet()` pose ensemble les explosions d'une propulsion, `file()` les traînées derrière les mains. `RALENTIS`, `SECOUSSES`, `HEURTS` pour le rythme, `PORTES` et `manquee` pour les touches.
- **Avant de montrer** : photographier la scène tous les quarts de seconde, et vérifier qu'entre deux clés la caméra ne traverse ni voiture ni corps, et que ce qui compte reste dans le cadre.

## La méthode, dans l'ordre

1. **Comprendre la scène voulue** : qui, où, ce qui se passe, comment elle finit (elle amène souvent un combat). Le dialogue est écrit par Claude et annoncé comme tel, pour que Théo le corrige. L'encre est le pouvoir du premier perso, pas le thème du jeu.
2. **Repérer le lieu** dans le jeu et le photographier (sous la pluie, de nuit), avant d'écrire les plans.
3. **Faire la liste des animations existantes**, puis créer celles qui manquent (fiche `inkbox-animation`). La deuxième scène en a demandé 13 nouvelles. Ne pas tordre une animation de jeu pour lui faire dire autre chose.
4. **Écrire la partition en données** : places, animations, répliques, effets, plans, au même temps. Tout se lit dans le temps de la scène (`placer(t)`), sans état caché : on peut sauter à n'importe quel instant.
5. **Les effets et pouvoirs sont ceux du jeu** (`affichage/cinema.ts` de chaque perso, `affichage/scene-effets.ts`). Rien n'est inventé pour la scène, sauf s'il doit resservir en combat.
6. **Brancher dans le jeu**, avec le moyen de la lancer.
7. **Contrôler image par image** (`sauter(t)`) : cadrages, lumière des visages, coups, contacts. Puis mesurer ce qui se mesure (pieds, sommets sous le sol, objets traversés).
8. **Tests** (`tests/cinematique.test.ts`, `tests/duel.test.ts`), version d'essai, puis la scène dans l'éditeur, à regarder avec Théo. Les blocages, les couleurs et le son se jugent sur son PC (fiche `inkbox-tournage`).
9. Mettre en ligne seulement sur son accord.

## Jouer la scène (les règles de Théo)

- **Mouvements naturels.** On change de cap en marchant, jamais en pivotant sur place. Un demi-tour le bras tendu a été jugé « pas naturel ». Aucun geste ne reste tendu pendant un déplacement.
- **Les pieds tiennent au sol** : la marche avance avec le chemin parcouru, à la vitesse de l'animation, et `appuis.ts` retient le reste.
- **Les mains ont une place.** Le premier perso les garde dans les poches de son jean (pas devant le ventre) ; un geste ne sort que la main qu'il prend.
- **Ils se regardent** et se font face. Une arrivée est placée bien en face, pas de travers.
- **Une glissade glisse vraiment au sol**, semelles posées.
- **Les visages se voient** : pas de main ni de perso devant pendant une réplique, pas de visage noir la nuit, pas de fumée sur une tête, personne qui sort du cadre par le haut.
- **Rien ne se traverse** : corps, murs, voitures, pics, tentacules.
- **Le décor est crédible** : un mur posé là pour être cassé se voit. Il en a fait une vraie cage d'escalier avec porte et numéro d'étage.

## Pièges déjà rencontrés

- **Saut de posture** : mesurer une assise avec `acteur.jouer(...)` coupait le fondu en cours. Mesurer toutes les poses avant, pendant un noir.
- **Blocage au lancement** (0,5 s) : tout construire d'avance, un morceau par image (`Duel.monter`), puis compiler les nuanceurs sans arrêter l'image (`Rendu.preparer`).
- **Encre au sol grise** sur une vraie carte graphique, noire en rendu logiciel : la lumière de nuit et le sol mouillé changent les couleurs. Vérifier sur son PC.
- **Son qui sature** sur les gros chocs : les crêtes au-dessus de 0,9 sont arrondies (`src/son/atelier.ts`).
- **Mesurer les pieds** par les sommets de la peau (les semelles), pas par les os : dans certaines poses les os restent à 24 cm du sol même posés.
