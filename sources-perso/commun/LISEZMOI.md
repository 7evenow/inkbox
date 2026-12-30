# Le corps commun

Demandé par Théo le 30 décembre : un seul corps, d'un seul tenant, le même pour tous les persos, qu'on rhabille et qu'on repeint. Ordre convenu : le corps et les mains d'abord, jugés dans des poses extrêmes ; puis un seul perso rhabillé ; puis les autres.

- `base.json` : le modèle de départ, à notre taille, avec ses poids. Il est d'un ami de Théo, qui l'a publié sur Sketchfab et lui a donné son accord (30 décembre).
- `modele.py` : la peau. Le corps de `base.json`, la tête validée du deuxième perso et des mains neuves, cousus puis lissés. 18 344 triangles ; ce que les habits cachent s'enlèvera au moment d'habiller.
- `squelette.py` : les os de tous les persos, sous les mêmes noms mais aux articulations du modèle (jambes plus longues d'environ 40 : les habits devront suivre), plus trois os par doigt et par pouce, plus huit os d'aide (`AIDES`) ; les poids ; les positions de main (`MAINS`).
- `poses.py` : les douze poses extrêmes. `voir.py` : des images sans carte graphique.
- `construire_commun.py SORTIE` : le `.glb` d'essai. `page.html` : la page où on le regarde, avec `commun.glb` à côté d'elle.
- `habiller.py` : le deuxième perso sur ce corps. Ses pièces viennent telles quelles de `../deuxieme/`, passent de l'ancien repos au nouveau, puis s'écartent de la peau. Gants, maillot, cou et cuisses ne sont plus des pièces : c'est la peau, peinte. `mains_dehors` ouvre un peu les bras quand une main entrerait dans le pantalon.
- `construire_habille.py SORTIE` : son `.glb` d'essai. `node page.cjs SORTIE` : sa page, avec les teintes et les étoffes souples prises dans le jeu.

**Défauts connus, dans les poses les plus serrées** : en boule, la bande orange du bras ressort un peu dans le dos de la veste ; sous l'aisselle, la veste fait de petits plis anguleux.

**Les os d'aide n'ont pas d'animation.** Le jeu devra les tourner à chaque image, après le geste : la moitié de la rotation de l'os d'après (`slerp` entre son repos et sa place, voir `page.html`). Pas encore fait dans `src/`.

Quatre doigts et un pouce : Théo l'a dit, les trois doigts des dessins sont une erreur. Le réglage « poing » des gestes déjà faits pilote tous les doigts (`main_du_poing`) : aucun geste n'est à réécrire.
