# Inkbox

Jeu 3D dans le navigateur (Three.js, TypeScript), dirigé par Théo, écrit avec Claude.

## À lire avant de toucher à quoi que ce soit

1. `REPRISE.md` : où en est le travail, branche par branche, et quoi faire ensuite.
2. `PASSATION.md` puis `CONSIGNES.md` : l'histoire du projet, les décisions de Théo, ses validations et ses refus.
3. `README.md` : les touches et les dossiers. `src/persos/LISEZMOI.md` avant de toucher à un perso.

Les méthodes sont dans `.claude/skills/`. Lire celle qui concerne la tâche **avant** de commencer :

| Tâche | Fiche |
| --- | --- |
| Une cinématique | `.claude/skills/inkbox-cinematique/SKILL.md` |
| Une animation, un geste | `.claude/skills/inkbox-animation/SKILL.md` |
| Un combat de boss | `.claude/skills/inkbox-boss/SKILL.md` |
| Filmer sur le PC de Théo | `.claude/skills/inkbox-tournage/SKILL.md` |

## Chercher dans le code

Pour se repérer dans un gros fichier TypeScript ou Python sans le lire en entier : `outils/carte/carte.sh outline <fichier>` (ses fonctions et leurs lignes), `def NOM`, `callers NOM`, puis ne lire que les lignes utiles. Pour un mot ou un texte en français, `grep` reste meilleur. La carte ne voit pas les `.glsl`.

## Travailler avec Théo

- Français, tutoiement, court, sans jargon. Ses messages sont souvent dictés : deviner le mot mal transcrit, et demander si le sens reste flou.
- Pour une grosse nouveauté (un boss, un pouvoir, un système), **discuter d'abord** : proposer une idée concrète, poser les questions qui lui reviennent, coder quand il dit d'y aller.
- **Rien n'est fusionné sur `main` sans son accord explicite.** `main` se met en ligne toute seule sur GitHub Pages. « C'est pas mal » n'est pas un accord. Quand il le donne, il aime que ça parte tout de suite.
- Avant cela, il essaie une version d'essai. Une étape jouable à la fois, puis attendre son avis.
- Il surveille sa consommation : pas de sous-agents en nombre, pas de rendu inutile, pas de tests complets relancés pour rien.
- Pousser après chaque morceau qui marche : le quota peut finir sans prévenir.
- Dire franchement ce qui n'a pas été vérifié (le son, la fluidité chez lui, la manette, le mouvement quand on n'a vu que des images fixes).

## Le niveau de qualité attendu

Il est très exigeant sur l'allure et les animations. Ces règles viennent de ses retours.

- **Fluide, jamais rigide.** Chaque geste part d'où finit le précédent. Tout le corps participe, pas seulement le bras. Il veut « l'impression que c'est une scène de film ».
- **Une action nouvelle a son geste à elle.** Un tir sans le bras tendu ni la pose de charge a été refusé. Un effet lancé sans que le corps le lance ne passe pas.
- **Cinématiques : la ligne Spider-Man.** Une seule prise qui suit l'action, des angles vivants, du dynamisme, jamais de champ contre champ. Détail et méthode dans la fiche `inkbox-cinematique`.
- **Rester dans le style déjà validé.** Les explosions du deuxième perso sont des étoiles à quatre branches et des éclats, jamais du feu ni de la fumée. L'encre du premier est liquide, noire, en coulées et en flaques, jamais des petites boules ni une couleur grise.
- **Rien d'inutile.** Une figure, un effet ou un marqueur doit servir. « Faut pas trop en faire. »
- **Crédible.** Les pieds ne glissent pas et touchent le sol, rien ne traverse un corps, un mur ou une voiture, les personnages se regardent quand ils se parlent, un décor n'a pas l'air posé exprès (voitures alignées sur des places, une vraie cage d'escalier).
- **Lisible en combat.** Chaque grosse attaque s'annonce, se voit et s'esquive.
- **Partir du réel.** Une pose se tire d'un vrai mouvement enregistré, pas de l'imagination.
- **Regarder avant de montrer**, de près, de face et de dos, pas seulement de profil. Corriger le défaut cité et tous ceux du même genre.
- **Chaque perso est à part** : ses animations, ses pouvoirs, ses sons. Le kit de combat du premier est validé : ne pas le changer sans demande.

## Commandes

```sh
npm install
npm run dev          # le jeu en local
npm run verifier     # types, tests, construction : avant chaque envoi qui touche au code
```
