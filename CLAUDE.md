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

**Avant d'ajouter un objet, une texture, un personnage, une lumière ou des particules : `AJOUTS.md`**, ce qu'il faut préparer à chaque fois (cartes de matière, poids de vent, lumière).

## La carte du code sur une machine neuve

Chaque fil du projet démarre sur une machine neuve : avant la première recherche dans le code, lancer `bash outils/carte/installer.sh` depuis le dépôt (environ 15 secondes, aucun token). Ensuite, suivre la section `graphify` en bas de ce fichier.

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
- **My Hero est la base, et le seul rendu** (Théo, 31 décembre : « l'ancien style, il n'existe plus »). Le jeu doit ressembler un pour un à la page des looks (`outils/looks/`), avec tous ses effets : ombres douces, lumière rebondie, matières, grain, étalonnage, bloom, profondeur de champ. Jamais de points, de hachures ni d'ombre violette plate. La page et le jeu partagent le même code (`src/affichage/heros/partage.js`) et les mêmes valeurs (`effets.ts`) : ne pas en écrire une deuxième version.
- **Le brouillard et les particules se dosent selon la situation** : lieu, heure, météo, scène, pouvoir. Même dessin que sur la page, mais leur quantité se règle dans `LIEUX` et `SOUS_LA_PLUIE` (`effets.ts`).
- **Rester dans le style déjà validé.** Les explosions du deuxième perso sont des étoiles à quatre branches et des éclats, et peuvent avoir de la flamme et de la fumée (l'ancienne règle « jamais de feu ni de fumée » est levée, Théo, 30 décembre). L'encre du premier est liquide, noire, en coulées et en flaques, jamais des petites boules ni une couleur grise.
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

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, use the graph before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. For a precise structural lookup, run a terse `file:line` command — `graphify def NAME`, `graphify callers NAME` / `graphify callees NAME` (add `--depth 3` for callers of callers), `graphify chain FROM TO`, `graphify importers FILE`, `graphify tests NAME`, or `graphify outline FILE`; `callers` already cross-checks with rg, so do not grep again to confirm. Use `graphify query "<question>"` for a broad question about how a feature spans files. Read raw files only for the lines these commands point to. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
