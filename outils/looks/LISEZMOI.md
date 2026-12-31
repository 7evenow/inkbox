# Les looks du deuxième

Une page d'essai, à part du jeu : le deuxième perso sur un toit, dessiné de onze façons. Demandée par Théo le 30 décembre pour voir quels looks le jeu pourrait prendre. Le look **My Hero** est devenu le rendu du jeu le 31 décembre : son code est dans `src/affichage/heros/partage.js`, que la page et le jeu utilisent tous les deux.

- `matieres.js` : la première passe, qui écrit couleurs, numéros de pièce et normales, sans style.
- `looks.js` : les onze looks, un nuanceur plein écran chacun. Pour en ajouter un, l'ajouter à `LOOKS`.
- `decor.js`, `app.js`, `index.html` : le toit, la scène et les boutons.
- `meme-scene.js` : le même toit, dessiné par le rendu du jeu, pour mesurer l'écart avec la page.
- `particules.js` : les pétales et les poussières, animés par la carte graphique.

Il manque à côté deux fichiers construits depuis `sources-perso/commun/` (le corps commun) : `deuxieme-commun.glb` (`python construire_habille.py DOSSIER`) et `habits.js` (`node page.cjs DOSSIER`). Publier ces fichiers ensemble comme page privée, avec `partage.js`, `vent.js` et `cheveux-au-vent.js` copiés à côté (et leurs imports `../../src/…` changés en `./…`). `meme-scene.js` ne se publie pas.

« Jeu actuel » dans la page imite l'ancien rendu du jeu, retiré depuis.

L'heure de la journée (`lHeure` dans `looks.js`) déplace le soleil et la nuit ; la dernière passe (`APRES`) pose la lumière dorée et la nuit sur tous les looks. My Hero lit en plus une ombre du perso au millimètre (`app.js`) : ses ombres sont de vraies ombres, jamais un motif dessiné par-dessus.

## Les effets à essayer

Sous la liste des looks, un interrupteur par technique de rendu demandée par Théo. Ils n'agissent que sur My Hero. Au départ, ils sont réglés comme Théo les a choisis le 30 décembre (10 h 30), tous allumés sauf le vent ; « Comme avant, sans effet » revient à l'ancien départ (`ANCIENS` dans `app.js`). Allumé, chacun montre ses curseurs (la liste `REGLAGES` de `app.js`) ; « Copier mes réglages » en fait un texte à coller dans la discussion. « Ombres de la lampe » donne au réverbère sa propre carte d'ombre et une flaque sans palier ; « Ombres douces » élargit la pénombre avec la distance à ce qui cache (soleil et lampe). Les nuanceurs de ces deux-là ne sont compilés que sur le toit d'essai (`OMBRES_PAGE`). Les autres looks servent de point de comparaison. « Lumière des fenêtres » fait éclairer chaque fenêtre allumée autour d'elle, sur sa façade.

## Ce que ça coûte

Le compteur en bas à droite dit ce que l'écran montre. « Mesurer le coût sur ma machine » chronomètre chaque image jusqu'à la fin du calcul et donne ce qu'on gagne en éteignant chaque effet. « Version allégée » (`uLeger`) divise environ par deux les échantillons de la lumière rebondie, de l'occlusion, des ombres et du brouillard.

## Le look My Hero et les effets

Le look My Hero ne met ni trait noir ni texture sur un effet. Il le reconnaît dans le tampon de contour du jeu : famille 198,
ou numéro 60 dans les familles 203 et 211. Un nouvel effet de lumière écrit donc `marquer(..., 60., 203.)`.
Son trait sur les persos et le décor est fin et de la couleur de ce qu'il cerne, et il disparaît au loin.

## Le vent dans les cheveux

`assouplir` (`app.js`) donne à chaque point sa souplesse, nulle à la racine : couettes et mèches de la nuque souples, frange peu, boucles du dessus presque fixes, macarons fixes. Chaque mèche a son propre décalage, pour que la chevelure n'ondule pas d'un bloc.
