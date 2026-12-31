---
name: inkbox-animation
description: Créer ou corriger une animation d'un personnage d'Inkbox (coup, geste, réaction, pose de cinématique), au niveau validé par Théo. À lire avant de toucher à un fichier de sources-perso.
---

# Animer dans Inkbox

**Refonte du deuxième perso (31 décembre) : ses gestes se font dans Blender, voir `sources-perso/deuxieme/natifs/LISEZMOI.md`.** Les essais Blender abandonnés ne concernaient que la modélisation (Théo). Ce qui suit vaut pour les autres.

Les animations sont **écrites en Python** dans `sources-perso/`, puis converties en `.glb`. Pas de logiciel d'animation : Blender a été essayé comme outil de retouche et abandonné (le module `bpy` sert seulement à construire les fichiers).

## Lire d'abord

- `CONSIGNES.md`, « Les animations de combat du deuxième perso sont à refaire » : le squelette commun, ses limites, et la méthode validée.
- `sources-perso/MOUVEMENT.md` : les mesures de vrais corps (coups, pieds, sauts, saltos), une source par ligne.

## La méthode validée

1. **Partir d'un vrai mouvement enregistré** (captures libres citées dans `MOUVEMENT.md`), jamais d'une pose inventée. En relever une dizaine de moments, puis grossir : élan, pas, rotation, contrepoids. Les captures ne vont jamais dans le dépôt, seulement les poses qu'on en tire.
2. **N'écrire que les poses clés** (`pose(...)`, `cles(...)` dans `animations.py`). Le moteur fait les courbes, le retard des mains et de la tête, les limites d'articulation (`articulations.py`, communes à tous).
3. **Un coup** : les hanches partent d'abord, puis l'épaule, le coude, le poing, qui arrive en arrondi et passe à travers. `cles(..., coup=True)`. Chez le deuxième perso, la pose qui touche porte `frappe="d"` ou `"g"` ; aucune autre pose dans les 0,1 s qui suivent ; le retour est plus lent que le coup, sinon on dirait qu'il « lance » le bras.
4. **Le coude reste bas**, un pied au moins reste au sol, le genou monte plié avant que le pied se déplie, le buste compense.
5. **Un point visé doit être à portée** : un bras tendu fait 300 depuis l'épaule (1000 = 1,79 m). Des cibles trop loin donnaient les bras lancés n'importe comment.
6. **Contrôler** : `python sources-perso/controler.py deuxieme` (ou `premier`, `ennemis`, `pnj`) passe tous les gestes au crible en moins d'une minute. Aucun chiffre ne remplace un regard sur la planche du geste.
7. **Regarder dans le jeu**, de près, de face et de dos.
8. Montrer un échantillon à Théo avant d'en refaire beaucoup.

## Ce que Théo refuse

« Rigide », « il lance ses bras », un coude qui remonte, une épaule qui se casse ou passe dans le corps, un genou retourné, un geste qui revient en garde entre deux coups, une pose qui se fige en l'air, une figure qui n'est pas causée par le mouvement, les mêmes gestes copiés d'un perso à l'autre.

Ce qui lui plaît : enchaînements où chaque coup part de la fin du précédent, plusieurs variantes d'une même action (jamais deux fois la même de suite), coups lourds et appuyés, réactions de celui qui encaisse selon l'endroit touché.

## Les coups reçus

Les règles (recul, bascule, envol, balayage, relevé) sont dans `src/simulation/mouvements/encaisser.ts`, communes à tous les persos ; `lancerEnLAir` (`boss/combat.ts`) dit ce que fait chaque attaque de boss. Les gestes : `sources-perso/encaisses.py`, construits par `construire_encaisses.py lui|elle`, puis `npm run alleger-gestes` vers `src/persos/*/encaisses.glb`. Théo garde la force des chutes. Le détail est à la puce « Encaisser » de `PASSATION.md`.

## Construire

Sans Blender installé :

```sh
pip install bpy numpy scipy scikit-image pillow shapely trimesh
python sources-perso/<dossier>/construire_<...>.py /tmp/sortie   # l'usage exact est en tête de chaque script
npm run alleger-gestes -- /tmp/sortie/<nom>.glb <destination>    # des gestes seuls
npm run alleger-perso -- /tmp/sortie/<nom>.glb src/persos/<nom>/<nom>.glb   # un perso
npm run decouper-premier                                          # le premier perso
```

Changer `articulations.py`, `animations.py` (dont `course()`) ou le squelette oblige à reconstruire tous les modèles. Pour ne reconstruire que quelques animations du premier perso : `outils/essai/vite/tour.sh`.

## Les autres outils

- `outils/studio/` : une page où Théo regarde et retouche les gestes (`LISEZMOI.md`).
- `outils/essai/` : filmer un finisher, une riposte, une esquive en planche d'images, sans carte graphique.
- Sur son PC, `Documents\jeu\generateur-images\` : un générateur d'images local pour des planches de poses (son `LISEZMOI.md` explique). Des idées de poses seulement, à relire une par une.
- La physique du perso, des ennemis et des voitures reste celle du jeu ; Rapier (essai, PR 21) ne sert qu'aux objets.
