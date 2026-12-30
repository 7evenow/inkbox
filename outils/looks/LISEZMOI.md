# Les looks du deuxième

Une page d'essai, à part du jeu : le deuxième perso sur un toit, dessiné de onze façons. Demandée par Théo le 30 décembre pour voir quels looks le jeu pourrait prendre. Rien ici n'est utilisé par le jeu.

- `matieres.js` : la première passe, qui écrit couleurs, numéros de pièce et normales, sans style.
- `looks.js` : les onze looks, un nuanceur plein écran chacun. Pour en ajouter un, l'ajouter à `LOOKS`.
- `decor.js`, `app.js`, `index.html` : le toit, la scène et les boutons.

Il manque à côté deux fichiers construits depuis `sources-perso/commun/` (le corps commun) : `deuxieme-commun.glb` (`python construire_habille.py DOSSIER`) et `habits.js` (`node page.cjs DOSSIER`). Publier les sept fichiers ensemble comme page privée.

« Jeu actuel » dans la page imite le rendu du jeu, ce n'est pas son code.

L'heure de la journée (`lHeure` dans `looks.js`) déplace le soleil et la nuit ; la dernière passe (`APRES`) pose la lumière dorée et la nuit sur tous les looks. My Hero lit en plus une ombre du perso au millimètre (`app.js`) : ses ombres sont de vraies ombres, jamais un motif dessiné par-dessus.
