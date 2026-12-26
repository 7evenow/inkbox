# Les PNJ

Tous ceux qu'on croise en ville. Même squelette, même style et mêmes outils que les persos principaux, en bien plus léger. Chacun est tiré au hasard, et le même numéro donne toujours la même personne.

- `pnj.glb` : toutes leurs pièces (visages, regards, coiffures, habits, accessoires) et tous leurs gestes. Il se construit avec `sources-perso/pnj/`.
- `teintes.ts` : leurs couleurs. Peaux, cheveux, tissus, chaussures.
- `garde-robe.ts` : qui porte quoi. `habiller(sort)` tire quelqu'un ; `habillerLeVoleur()` est toujours le même.
- `gestes.ts` : ce qu'ils font selon ce qui leur arrive.
- `apparence.ts` : le modèle, tel que le jeu le lit.

## Ajouter une pièce

1. La modeler dans `sources-perso/pnj/visages.py`, `coiffures.py` ou `habits.py`. Son cinquième argument est le nom qu'elle portera dans le jeu.
2. Reconstruire : `python sources-perso/pnj/construire_pnj.py DOSSIER`, puis `npm run alleger-perso -- DOSSIER/pnj.glb src/pnj/pnj.glb`.
3. Mettre ce nom dans une liste de `garde-robe.ts`.

## Ajouter une réaction

1. Le geste dans `sources-perso/pnj/animations_pnj.py`, puis reconstruire.
2. Une ligne dans `REACTIONS` (`gestes.ts`) : quand il est dans cet état, il fait ce geste. Tous les PNJ l'ont aussitôt.

Les tests (`tests/pnj.test.ts`) refusent une pièce oubliée, un geste manquant ou quelqu'un de trop lourd.
