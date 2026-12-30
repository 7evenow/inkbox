# Les looks du deuxième

Une page d'essai, à part du jeu : le deuxième perso sur un toit, dessiné de onze façons. Demandée par Théo le 30 décembre pour voir quels looks le jeu pourrait prendre. Rien ici n'est utilisé par le jeu.

- `matieres.js` : la première passe, qui écrit couleurs, numéros de pièce et normales, sans style.
- `looks.js` : les onze looks, un nuanceur plein écran chacun. Pour en ajouter un, l'ajouter à `LOOKS`.
- `decor.js`, `app.js`, `index.html` : le toit, la scène et les boutons.
- `particules.js` : les pétales et les poussières, animés par la carte graphique.

Il manque à côté deux fichiers construits depuis `sources-perso/commun/` (le corps commun) : `deuxieme-commun.glb` (`python construire_habille.py DOSSIER`) et `habits.js` (`node page.cjs DOSSIER`). Publier les huit fichiers ensemble comme page privée.

« Jeu actuel » dans la page imite le rendu du jeu, ce n'est pas son code.

L'heure de la journée (`lHeure` dans `looks.js`) déplace le soleil et la nuit ; la dernière passe (`APRES`) pose la lumière dorée et la nuit sur tous les looks. My Hero lit en plus une ombre du perso au millimètre (`app.js`) : ses ombres sont de vraies ombres, jamais un motif dessiné par-dessus.

## Les effets à essayer

Sous la liste des looks, un interrupteur par technique de rendu demandée par Théo. Ils n'agissent que sur My Hero et sont éteints au départ. Allumé, chacun montre ses curseurs (la liste `REGLAGES` de `app.js`) ; « Copier mes réglages » en fait un texte à coller dans la discussion. « Ombres de la lampe » donne au réverbère sa propre carte d'ombre et une flaque sans palier ; « Ombres douces » élargit la pénombre avec la distance à ce qui cache (soleil et lampe). Les nuanceurs de ces deux-là ne sont compilés que sur le toit d'essai (`OMBRES_PAGE`). Les autres looks servent de point de comparaison.

## Le look My Hero et les effets

Le look My Hero ne met ni trait noir ni texture sur un effet. Il le reconnaît dans le tampon de contour du jeu : famille 198,
ou numéro 60 dans les familles 203 et 211. Un nouvel effet de lumière écrit donc `marquer(..., 60., 203.)`.
Son trait sur les persos et le décor est fin et de la couleur de ce qu'il cerne, et il disparaît au loin.
