# Le corps commun

Demandé par Théo le 30 décembre : un seul corps, d'un seul tenant, le même pour tous les persos, qu'on rhabille et qu'on repeint. Ordre convenu : le corps et les mains d'abord, jugés dans des poses extrêmes ; puis un seul perso rhabillé ; puis les autres.

- `base.json` : le modèle de départ, à notre taille, avec ses poids. Il est d'un ami de Théo, qui l'a publié sur Sketchfab et lui a donné son accord (30 décembre).
- `modele.py` : la peau. Le corps de `base.json`, la tête validée du deuxième perso et des mains neuves, cousus puis lissés. 18 344 triangles ; ce que les habits cachent s'enlèvera au moment d'habiller.
- `squelette.py` : les os de tous les persos, sous les mêmes noms mais aux articulations du modèle (jambes plus longues d'environ 40 : les habits devront suivre), plus trois os par doigt et par pouce, plus huit os d'aide (`AIDES`) ; les poids ; les positions de main (`MAINS`).
- `poses.py` : les douze poses extrêmes. `voir.py` : des images sans carte graphique.
- `construire_commun.py SORTIE` : le `.glb` d'essai. `page.html` : la page où on le regarde, avec `commun.glb` à côté d'elle.
- `plis.py` : les poids des coudes, des poignets et des manches, appliqués à la fin de chaque construction (validé par Théo le 31 décembre, jambes d'origine). Pour un `.blend` construit avant : `blender FICHIER.blend --background --python plis.py`.
- `doigts.py` : les doigts (validés par Théo le 31 décembre) : poids posés sur les articulations, os verrouillés, limites naturelles et une poignée IK par doigt (propriété `IK` de la poignée, à 0 dans les fichiers d'animation). Pour un `.blend` construit avant : `blender FICHIER.blend --background --python doigts.py`.
- `habiller.py` : le deuxième perso sur ce corps. Ce qui collait au corps (gants, maillot, cou, cuisses) est la peau, peinte. Le pull et le short sont recoupés dans les mailles du corps, les brassards enfilés sur la manche, les pans décollés du pantalon avec leurs os ; le reste vient de `../deuxieme/` et passe de l'ancien repos au nouveau. `mains_dehors` ouvre un peu les bras quand une main entrerait dans le pantalon.
- `coudre.py` : les outils de couture : tailler une pièce dans le corps, enfiler une bande, reposer un dessin.
- `texturer.py` : met les habits à plat et peint leurs dessins dans deux images, au soleil et à l'ombre.
- `cartes.py` : les cartes des matières : occlusion mesurée par rayons, rugosité et métal (`../deuxieme/matieres.json`), relief des coutures et des bandes. Par sommet pour tout le corps, en images pour les habits peints (`cartes-matiere.png`, `cartes-relief.png`, à passer en `.webp` de 1024 à côté du modèle : `matieres.webp`, `relief.webp`). Pas d'emissive : rien ne brille sur lui.
- `forme.py` : la silhouette propre à un perso, lue dans son dossier (`../deuxieme/forme.json` : hanches, fesses, cuisses, genoux, mollets, en pixels). Sans ce fichier, le corps commun ne bouge pas d'un sommet. Mêmes sommets, mêmes os, mêmes poids. Une cuisse est ronde : elle change sur tout son tour, à vérifier aussi de profil et sans le pantalon, jusqu'à la cheville. Ne jamais amincir une partie cachée pour qu'elle ne perce pas : sous le pantalon, la jambe garde sa forme et passe derrière lui au dessin (`devant` négatif, construire_habille.py). **Un habit ajusté (short, ceinture) suit la peau ; un habit ample (`AMPLES` dans habiller.py : pantalon, pans) ne bouge que là où le corps a pris toute la place libre**, et tombe droit (demande de Théo).
- `manchettes.py` : **`revers` est celui que Théo a choisi**, monté par défaut. Les autres restent de côté : `construire_habille.py SORTIE 2048 bracelet` (ou `pointes`, `sans`, et `bloc`, l'original).
- `souplesse.ts` : les tissus souples de ce perso. Une manche garde sa taille et se déplace autour du bras (os `manche`, `manchebout`). Les pans se choisissent avec `enToile` : en vraie toile (`toile.ts`), ou ceux d'avant, gardés pour que Théo compare. Celui d'avant est une étoffe en cinq morceaux (`MORCEAUX`, habiller.py), raide à la ceinture et de plus en plus souple vers la pointe ; chaque morceau suit le précédent avec un peu de retard et ne se plie jamais au-delà d'un angle (`TISSU`). `pansSouples` règle la souplesse de 0 à 1, conseillée à 0,6, **valeur à choisir par Théo** sur la page ; `glisse_du_pan` (habiller.py) a mesuré le pantalon pour qu'il reste dehors. Il remplacera celui de `src/` quand le corps sera branché dans le jeu.
- `toile.ts` : les pans en vraie toile. 82 points par pan, reliés par des fils qui ne s'étirent pas ; ils plient dans tous les sens et chaque pointe vit seule. Posés sur la surface du pantalon et du short relevée par `toile_du_pan` (habiller.py), portée par les mêmes os. Garde-fous : pas de pli serré ni de mise en boule (`PLI`, `LARGEUR`), jamais dans le pull en tombant (`PLAFOND`, `PESE`), petits pas de durée fixe (`CADENCE`). La maille et ses normales sont redessinées à chaque image. Coût mesuré ici, sans carte graphique : 1,7 ms par image à 60 images par seconde pour les deux, tout sur le processeur. `vent` : l'air de la course, donné par la page parce qu'il y court sur place ; dans le jeu, le déplacement réel suffit.
- `construire_habille.py SORTIE [1024]` : son `.glb` d'essai. `node page.cjs SORTIE` : sa page.

La fiche « créer un perso » viendra quand Théo aura tout testé (il l'a demandé).

**Défauts connus** : bras au ciel, un petit pli reste ouvert à l'aisselle ; cuisse levée très haut, un pli du pantalon peut encore frôler le bord arrière du pan.

**Les os d'aide n'ont pas d'animation.** Le jeu devra les tourner à chaque image, après le geste : la moitié de la rotation de l'os d'après (`slerp` entre son repos et sa place, voir `page.html`). Pas encore fait dans `src/`.

Quatre doigts et un pouce : Théo l'a dit, les trois doigts des dessins sont une erreur. Le réglage « poing » des gestes déjà faits pilote tous les doigts (`main_du_poing`) : aucun geste n'est à réécrire.

## Dans le jeu

- Le modèle : `python construire_habille.py DOSSIER 2048 revers jeu`, puis `npm run alleger-perso -- DOSSIER/deuxieme-commun.glb src/persos/deuxieme/deuxieme.glb`. Sans gestes, sauf les trois mains (plate, naturelle, poing) ; ses pans tiennent au bassin, la toile les pose.
- Ses cartes : copier `DOSSIER/cartes-matiere.png` et `cartes-relief.png` en `src/persos/deuxieme/matieres.webp` et `relief.webp` (1024 points). `CorpsCommun.cartes` les coupe une à une pour les comparer.
- `src/affichage/transposition.ts` passe chaque geste du squelette d'avant à celui-ci, au chargement (0,1 s pour les 161 du deuxième).
- `src/affichage/articulations.ts` : os d'aide et doigts, à chaque image. `corps-commun.ts` : matières, envers, textures, pans. `toile.ts` : la toile elle-même, la même que sur la page.
- Rien de tout ça ne nomme un perso : le suivant n'a qu'à dire `corpsCommun: true` et à construire son corps avec `new CorpsCommun(moule)`.
