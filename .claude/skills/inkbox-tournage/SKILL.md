---
name: inkbox-tournage
description: Filmer une scène ou des animations d'Inkbox sur le PC de Théo, avec sa carte graphique, et mesurer la fluidité. À lire avant de produire une vidéo.
---

# Filmer sur le PC de Théo

Les vidéos se filment **sur son PC, avec sa carte graphique** (AMD), jamais en rendu logiciel dans le cloud : il l'a demandé, et c'est là qu'on voit les vraies couleurs, le son et les blocages. Il faut le dossier `Documents\jeu` relié au projet et une session qui tourne sur son PC (Remote Control).

## La méthode

1. Dans une **copie à part du dépôt**, sur la branche à filmer : `npm ci`, puis `npx vite --port 4200` (le mode dev donne `window.inkbox`).
2. Lancer un Chrome piloté par Playwright **sans les options `swiftshader`** (sinon rendu sur le processeur). Vérifier que la carte est bien utilisée (le nom du rendu WebGL), et que Windows la montre au travail.
3. **Image par image** : bloquer `requestAnimationFrame`, avancer avec `partie.avancer(1/60, demande)` ou `scene.sauter(t)`, dessiner avec `partie.dessiner()`, lire `#toile` en JPEG, puis assembler avec ffmpeg (absent du système de son PC : utiliser un ffmpeg fourni par un paquet, sans rien installer dans Windows sans demander).
4. Exporter la belle version (1080p, 60 images par seconde) dans `Documents\jeu\`, et une version allégée (720p, 30 images par seconde) à lui envoyer dans la conversation.
5. **Regarder la vidéo** et dire ce qui ne va pas, avec les instants, avant qu'il la voie.
6. Mesurer la fluidité à part, à la taille de son écran (3440 × 1440), premier lancement compris.
7. Fermer ce qu'on a lancé. Ne pas toucher à ses réglages ni à ses autres programmes. Ne pas filmer pendant que le générateur d'images calcule.

Exemple de mise en scène image par image : `outils/tournage/coups-recus.cjs` (à adapter : retirer `swiftshader`, changer la police de `drawtext`).

Repères mesurés le 28 décembre : environ 230 à 240 images par seconde sur les cinématiques ; une image sort en 12 ms. Sa machine est puissante : cela ne garantit rien pour un PC modeste.
