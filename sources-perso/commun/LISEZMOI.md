# Le corps commun

Demandé par Théo le 30 décembre : un seul corps, d'un seul tenant, le même pour tous les persos, qu'on rhabille et qu'on repeint. Ordre convenu : le corps et les mains d'abord, jugés dans des poses extrêmes ; puis un seul perso rhabillé ; puis les autres.

- `base.json` : le modèle que Théo a choisi (« base mesh low poly character », page d'origine à lui demander), à notre taille, avec ses poids. **Pas dans le dépôt, qui est public, tant que sa licence et son auteur ne sont pas vérifiés.** Il est dans les fichiers du projet, `corps-commun/base.json` : sans lui, rien ne se construit. À citer si la licence le demande.
- `modele.py` : la peau. Le corps de `base.json`, la tête validée du deuxième perso et des mains neuves, cousus puis lissés. 18 344 triangles ; ce que les habits cachent s'enlèvera au moment d'habiller.
- `squelette.py` : les os de tous les persos, sous les mêmes noms mais aux articulations du modèle (jambes plus longues d'environ 40 : les habits devront suivre), plus trois os par doigt et par pouce, plus huit os d'aide (`AIDES`) ; les poids ; les positions de main (`MAINS`).
- `poses.py` : les douze poses extrêmes. `voir.py` : des images sans carte graphique.
- `construire_commun.py SORTIE` : le `.glb` d'essai. `page.html` : la page où on le regarde, avec `commun.glb` à côté d'elle.

**Les os d'aide n'ont pas d'animation.** Le jeu devra les tourner à chaque image, après le geste : la moitié de la rotation de l'os d'après (`slerp` entre son repos et sa place, voir `page.html`). Pas encore fait dans `src/`.

Quatre doigts et un pouce : Théo l'a dit, les trois doigts des dessins sont une erreur. Le réglage « poing » des gestes déjà faits pilote tous les doigts (`main_du_poing`) : aucun geste n'est à réécrire.
