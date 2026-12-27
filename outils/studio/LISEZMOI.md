# Le studio d'animation

Une page à part du jeu, pour regarder et corriger une animation avant de l'y mettre. Elle prend les modèles, les gestes et le moteur du dépôt : aucune copie, aucun format d'échange.

```sh
python outils/studio/poses.py                    # lit les poses clés dans sources-perso/ (mêmes modules que construire_perso.py)
npx vite build -c outils/studio/vite.config.ts   # la page, dans dist-studio/
```

Sans `poses.json`, tout marche sauf les retouches.

## Le trajet d'une retouche

1. Dans la page, Théo déplace un point ou change une valeur. L'aperçu se calcule sur place. La page garde ce qu'il change, rien ne part vers GitHub : **elle n'a aucune clé**.
2. « Envoyer à Claude » écrit dans la discussion du studio. Les valeurs exactes sont dans la base de la page : `retouches/<geste>` (`{ geste, poses: { "1": { d: [..] } } }`, le rang de la pose part de 0) et `notes/<id>`.
3. Claude en fait `[{ "geste", "pose", "valeurs" }]` et lance `python3 outils/studio/retoucher.py retouches.json`. Seuls ces nombres-là changent dans `sources-perso/deuxieme/*.py`. `--essai` montre sans écrire.
4. Il recalcule les gestes, regarde le résultat, relance `poses.py`, reconstruit la page, efface les fiches intégrées, et marque les commentaires `etat: 'fait'` avec sa `reponse`.

## Les fichiers

- `studio.ts` : la page. `carnet.ts` : ce qu'elle garde et ce qu'elle envoie. `question.ts` : ce que Claude sait quand on lui demande une retouche dans la page.
- `acteur.ts` : un perso seul. **Un nouveau perso y a sa ligne**, `CORPS`. `plateau.ts` : les coups de grâce et les coups, dans une vraie partie sur un sol vide.
- `arrets.ts` : les arrêts de voiture, joués dans la vraie simulation puis rejoués avec la présence du jeu (gestes et explosions), elle et la voiture seules. « Effets » coupe les explosions.
- Les boutons « Chaleur », « Rythme », « Forme », « Air », « Éclats » et « Fumée » allument ce que le jeu ajoute aux étoiles (`ESSAI`, dans `affichage/gerbes.ts`) : les éteindre montre ce que chacun apporte. Ils valent pour les arrêts et pour tout ce qui se joue « Dans le jeu », dont les « Déplacements à explosions » (`plateau.ts`).
- `retouche.ts` et `bras.ts` : l'aperçu. Sur la pose retouchée, il est très proche de `bagarre.py` et `tendre.py` ; entre deux poses aussi. Une place qui a un nom (« garde ») devient un point dès qu'on touche à ce bras ou au buste.
- `ecriture.py` : où chaque pose est écrite. `poses.py` la lit, `retoucher.py` la change.

Se retouchent : les poses écrites en nombres des gestes de combat du deuxième perso. Pas celles que plusieurs gestes partagent, ni celles qui sont calculées. Les autres animations se regardent et se commentent.
