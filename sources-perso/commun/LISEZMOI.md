# Le corps commun

Demandé par Théo le 30 décembre : un seul corps, d'un seul tenant, le même pour tous les persos, qu'on rhabille et qu'on repeint. Ordre convenu : le corps et les mains d'abord, jugés dans des poses extrêmes ; puis un seul perso rhabillé ; puis les autres.

- `modele.py` : la peau. Une cage de boucles, lissée une fois. 19 008 triangles ; ce que les habits cachent s'enlèvera au moment d'habiller.
- `squelette.py` : les os de tous les persos, à la même place, plus trois os par doigt et par pouce, plus huit os d'aide (`AIDES`) ; les poids ; les positions de main (`MAINS`).
- `poses.py` : les douze poses extrêmes. `voir.py` : des images sans carte graphique.
- `construire_commun.py SORTIE` : le `.glb` d'essai. `page.html` : la page où on le regarde, avec `commun.glb` à côté d'elle.

**Les os d'aide n'ont pas d'animation.** Le jeu devra les tourner à chaque image, après le geste : la moitié de la rotation de l'os d'après (`slerp` entre son repos et sa place, voir `page.html`). Pas encore fait dans `src/`.

Trois doigts et un pouce, comme sur les dessins. Le réglage « poing » des gestes déjà faits pilote tous les doigts (`main_du_poing`) : aucun geste n'est à réécrire.
