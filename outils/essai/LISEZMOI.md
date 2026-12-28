# Outils d'essai du combat

Pour regarder et construire les animations sans carte graphique. Ils ne font pas partie du jeu.

## Installer

```sh
mkdir -p /tmp/essai && cp -r outils/essai/. /tmp/essai/
python3 -m venv /tmp/essai/venv && /tmp/essai/venv/bin/pip install bpy numpy scipy scikit-image pillow shapely trimesh
cp /home/user/inkbox/sources-perso/combat/perso.glb /tmp/essai/vite/base.glb
cd /home/user/inkbox && npx vite --port 4200 --strictPort &
```

Les chemins supposent le dépôt dans `/home/user/inkbox`.

## Regarder un finisher

`bash /tmp/essai/fi.sh ARME RANG NOM PAS TUILES [AUTRES] ["OPTIONS"]`, qui fait la planche `/tmp/essai/p_NOM.jpg`.

- `ARME` : `lame`, `tentacules`, ou `-` pour les poings. `RANG` : 0, 1 ou 2, dans l'ordre de `SCENES`.
- `PAS` : une image tous les tant de soixantièmes de seconde. `TUILES` : `6x6`.
- `AUTRES` : 1 pour laisser les deux autres mannequins à côté.
- `OPTIONS` : `des:60,a:90` (seulement ces pas), `cote:-1` (l'autre côté de la caméra), `bouge:1` (il pousse le manche à la fin), `sur:[[6,0],[8,1]]` (la place des deux autres), `x`, `z`, `cap`.
- Agrandir : `bash /tmp/essai/zoom.sh NOM PREMIÈRE NOMBRE 4x6 480`, qui fait `/tmp/essai/z_NOM.jpg`.

Les autres scénarios : `s/rip.js` (contres et ripostes), `garde.js`, `esquive.js`, `grace.js` (coups de grâce) et `suite.js` (un bout de combat). Leurs options sont sur leur première ligne. Exemple : `bash /tmp/essai/s/pl.sh NOM s/rip.js "{arme:'lame',pas:4}" 6x6`.

## Construire vite

`bash /tmp/essai/vite/tour.sh "Final traine" "Traine"` ne reconstruit que ces animations, les greffe dans `base.glb` et allège le perso : 13 s au lieu de presque 3 min. Avant de mettre en ligne, refaire la construction complète (voir `PASSATION.md`).

`vite/dir.py`, `vise.py` et `poing2.py` disent où pointe un bras, et cherchent les angles pour qu'il vise un endroit.

## Vérifier la version construite

```sh
cd /home/user/inkbox && NODE_ENV=development npx vite build --outDir /tmp/essai/enligne2 --emptyOutDir
python3 -m http.server 4301 --directory /tmp/essai/enligne2 &
export NODE_PATH=$(npm root -g)
for f in normale lame tentacules; do node /tmp/essai/verif/bundle.cjs http://localhost:4301/ $f & done; wait
```

`bundle.cjs` lance les neuf finishers avec la touche G et compte les erreurs. `repart.cjs` mesure en combien de temps il repart après le dernier coup.

## Depuis la séparation des persos (26 décembre)

- `trace/` : rejouer le premier perso avec l'ancien code (`git archive f8d26ef`, servi sur 4210) et le nouveau (4200), et tout comparer. `lancer.sh neuf 0 400 30` puis `comparer.cjs` pour les parties sans écran, `b.sh 1 2 3 4` pour le vrai jeu, `refs.sh` pour refaire les références.
- `final.cjs URL` : la version construite, comme en ligne. Choisit, joue, change de perso, et dit ce que la page montre.
- `page2.cjs` : captures de l'accueil et du panneau avec les deux persos (serveur de développement, 4200).
- `mutations3.py` : casse exprès l'assemblage, dans une copie du dépôt, pour vérifier que les tests s'en aperçoivent.

## Une grande ville (26 décembre)

La salle d'essai reposée 64 fois, sur le serveur de développement (4200). Le plan qui en sort est dans `CONSIGNES.md`, « Garder une grande ville fluide ».

- `ville-regles.cjs` : ce que coûte un pas des règles du jeu, pour chaque perso, avec 1, 16 et 64 salles.
- `ville-dessin.cjs` : ce qu'on dessinerait d'un bloc, par quartiers devant la caméra, puis avec des silhouettes au loin.
- `ville-persos.cjs` : ce que pèsent les personnages à l'image, et la recherche d'un bord pour le fouet.
