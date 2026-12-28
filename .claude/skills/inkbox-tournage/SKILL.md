---
name: inkbox-tournage
description: Filmer une scène ou des animations d'Inkbox sur le PC de Théo, avec sa carte graphique, et mesurer la fluidité. À lire avant de produire une vidéo.
---

# Filmer sur le PC de Théo

Les vidéos se filment **sur son PC, avec sa carte graphique** (AMD), jamais en rendu logiciel dans le cloud : il l'a demandé, et c'est là qu'on voit les vraies couleurs, le son et les blocages. Il faut le dossier `Documents\jeu` relié au projet et une session qui tourne sur son PC (Remote Control).

**Les scripts sont prêts, ne pas les réécrire : `outils/tournage/`, et son `LISEZMOI.md` à lire en entier** (installation, image par image, son, mesure de la fluidité, pièges). Une copie peut se trouver sur son PC dans `Documents\jeu\tournage\` : celle du dépôt fait foi. Leurs paquets (`playwright-core`, `mediabunny`) s'installent dans leur dossier et ne vont pas dans ceux du jeu.

## La méthode

1. Dans une **copie à part du dépôt**, sur la version à filmer : `npm ci`, puis `npm install` dans `outils/tournage/`. Pas de serveur à lancer, les scripts le font.
2. `node sonde.mjs` d'abord : « sans fenêtre » doit nommer la carte graphique, pas `SwiftShader`.
3. `filmer-duel.mjs`, `filmer-balade.mjs` ou `filmer-coups.mjs`. Pour une nouvelle scène, partir du plus proche. Essai rapide de 5 secondes avant le film entier.
4. **Regarder les planches de `planches/` et la vidéo**, et dire ce qui ne va pas, avec les instants, avant qu'il la voie.
5. La version 1080p à 60 images par seconde dans `Documents\jeu\` ; `alleger.mjs` pour la version à lui envoyer (20 Mio au plus), puis `verifier.mjs`.
6. Mesurer la fluidité à part (`fluidite-*.mjs`), à la taille de son écran (3440 × 1440), premier lancement compris. La vidéo image par image ne montre pas les saccades.
7. Fermer ce qu'on a lancé. Ne pas toucher à ses réglages ni à ses autres programmes. Ne pas filmer ni mesurer pendant que le générateur d'images calcule.

Aucun ffmpeg n'est nécessaire, et il n'y en a pas sur son système : ne rien installer dans Windows sans demander.
