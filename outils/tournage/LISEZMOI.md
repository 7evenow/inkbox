# Filmer et mesurer le jeu avec une vraie carte graphique

Ces scripts pilotent le Chrome installé sur le PC, sans fenêtre. Ils filment les cinématiques image par image, avec leur son, et mesurent la fluidité. Ils ne modifient pas le jeu : tout passe par `window.inkbox`, que la page n'expose qu'en développement (`import.meta.env.DEV` dans `src/principal.ts`).

Testés le 28 décembre 2026 sous Windows 11, avec Chrome 159, Node 24 et une Radeon RX 9070 XT, sur le commit `3f6d370`.

## Démarrer

Il faut Node 22 ou plus et Google Chrome. Ni ffmpeg, ni Playwright complet.

```
cd outils/tournage && npm install     # playwright-core et mediabunny, à part des dépendances du jeu
cd ../.. && npm ci                    # le jeu
```

Les scripts prennent le dépôt qui les contient. Pour filmer une autre branche, donner le chemin d'une autre copie dans la variable `JEU` :

```
JEU=/chemin/vers/inkbox node filmer-duel.mjs                 # bash
$env:JEU = 'C:\chemin\inkbox'; node filmer-duel.mjs          # PowerShell
```

Travailler dans une copie à part du dépôt, sur le commit à filmer (avec `JEU` si cette copie n'a pas encore ces scripts). Pas de serveur à lancer : chaque script démarre Vite, puis le ferme. Le port est 5199, ou le suivant s'il est pris.

**Toujours commencer par `node sonde.mjs`.** « Sans fenêtre » doit nommer la carte graphique. S'il dit `SwiftShader`, c'est le processeur qui dessine, et aucune mesure de fluidité ne vaut.

## Les scripts

| Script | Ce qu'il fait |
| --- | --- |
| `sonde.mjs` | dit si Chrome dessine avec la carte graphique, en WebGL et en WebGPU |
| `filmer-camera.mjs [sortie.mp4] [noms] [dynamisme]` | la caméra du jeu en mouvement sur des parcours (`scenes-camera.mjs`), au format large, avec ce qu'elle a fait en chiffres |
| `filmer-balade.mjs [secondes] [sortie.mp4]` | la première cinématique, du pont au toit |
| `filmer-duel.mjs [secondes] [sortie.mp4]` | la scène du toit du parking, avec ses vérifications |
| `filmer-fuite.mjs [sortie.mp4] [secondes]` | la fin du final puis la fuite du boss |
| `filmer-mue.mjs [sortie.mp4] [secondes]` | la mue, entre la phase 2 et la phase 3 du boss ; refuse de filmer sans carte graphique |
| `filmer-coups.mjs [sortie.mp4] [essai]` | les réactions aux coups, puis un vrai passage du combat de boss en phase 2 |
| `alleger.mjs film.mp4 [leger.mp4]` | une version 720p sous 20 Mio |
| `verifier.mjs film.mp4` | lit la vidéo : durée, images, son |
| `extraire.mjs film.mp4 planche.jpg 12.3 58.8` | des images prises dans le fichier, à ces secondes |
| `comparer-son.mjs avant.mp4 apres.mp4` | saturation, et secondes dont le niveau a changé |
| `fluidite-duel.mjs [largeur] [hauteur]` | la scène du toit en temps réel, chaque image chronométrée |
| `fluidite-lancement.mjs [premier\|deuxieme] [essais]` | ce que coûtent l'appui sur F et les six premières secondes |
| `fluidite-accueil.mjs` | les blocages pendant que l'accueil s'affiche |
| `semelles.mjs` | la hauteur des semelles pendant la glissade finale |
| `cartes.mjs [dossier]` | les cartes de matière du deuxième perso : chacune seule, avec et sans, de jour et de nuit, et leur coût |
| `commun.mjs` | ce que tous partagent |

`filmer-balade.mjs` et `filmer-duel.mjs` : `999` secondes pour la scène entière, `5` pour un essai rapide. Chaque tournage écrit des planches de vignettes dans `planches/`. **Les regarder toutes avant d'envoyer la vidéo** : c'est là que se voient les défauts.

L'enchaînement habituel, environ deux minutes :

```
node filmer-duel.mjs 999 duel.mp4
node alleger.mjs duel.mp4 duel-leger.mp4
node verifier.mjs duel-leger.mp4
node extraire.mjs duel.mp4 planche.jpg 7.5 49.5 56.6
```

La version 1080p à 60 images par seconde est à garder sur le PC. La version légère est pour l'app.

## Comment ça marche

**La carte graphique.** `playwright-core` lance le Chrome installé (`channel: 'chrome'`, `headless: true`), sans autre option. Ne pas mettre `--disable-gpu`, `--use-gl=swiftshader` ni `--use-angle=swiftshader` : ils forcent le processeur. Sur une image de la première scène, l'écart mesuré était de 12 ms contre 1,7 s.

**Image par image.** On remplace `requestAnimationFrame` pour arrêter la boucle du jeu. Ensuite, pour chaque image : `partie.avancer(1 / 60, demande)`, puis `partie.dessiner()`, puis la toile est recopiée dans un canvas 1920x1080. La vidéo est donc parfaitement régulière : **elle ne montre pas les saccades du jeu**, qui se mesurent à part. Le jeu dessine en 2560x1440 (`devicePixelRatio` à 4/3), ce qui affine les traits.

**Ce que la toile ne contient pas.** Les bandes noires, les sous-titres, le fondu au noir et le titre « Le traître » sont des éléments de la page. Les scripts les redessinent dans le canvas à partir de leur style. Tout nouvel élément de page sera à ajouter dans `composer`. L'interface de combat (barres de vie) n'est pas redessinée.

**Le son.** Le jeu fabrique ses bruits par le calcul. On lui donne un `OfflineAudioContext` par `partie.son.demarrer(contexte)`. Ce contexte est suspendu à chaque soixantième de seconde, on calcule l'image, puis il reprend : le son reste calé sur l'image.

**L'assemblage.** `mediabunny` tourne dans la page et utilise l'encodeur de Chrome : H.264 et AAC dans un mp4, sans ffmpeg. Le fichier sort par un téléchargement que Playwright enregistre.

**Lancer une scène**

- Balade : jouer le deuxième perso (`localStorage['inkbox.perso'] = 'deuxieme'`), le placer près de `RENDEZ` (voir `src/cinematique/balade.ts`), puis `partie.parler()`.
- Parking : attendre `partie.duel`, placer le perso en (-148.5, 13.65, -79), puis `partie.parler()`.
- Boss : `await partie.affronter()`. Pour la phase 2, mettre `jeu.boss.boss.pv` aux deux tiers de `pvMax`.
- `partie.scene.sauter(t)` va droit à un instant.

## Mesurer la fluidité

`commun.mjs` enveloppe la boucle du jeu et note, pour chaque image : l'écart avec la précédente, le temps au processeur, et le temps sur la carte (`EXT_disjoint_timer_query_webgl2`). À lire :

- **la moyenne et le 99e centile**, pour la fluidité générale ;
- **les pires écarts**, avec le temps de l'image d'avant, pour trouver ce qui bloque et quand ;
- un écart de plus de 17 ms se voit sur un écran à 60 images par seconde.

Repères en 3440x1440 sur la RX 9070 XT, la limite de Chrome y étant de 240 images par seconde :

| Scène | Images par seconde | Pire écart |
| --- | --- | --- |
| Balade (`aeb3645`) | 221 | 50 ms, à la première image |
| Parking (`ea2fa17`) | 238 | 8,5 ms |
| Parking (`bf8da02`) | 231 | 21 ms, PC occupé par ailleurs |

Une seule mesure à la fois, et rien de lourd à côté : un générateur d'images ou un autre tournage fausse tout. Avant de conclure à une régression, remesurer l'ancienne version juste après la nouvelle, avec `JEU`. Ces chiffres viennent d'un PC puissant : ils ne disent rien d'un petit PC ni d'un téléphone.

## Les pièges

- **Son muet.** Le volume se règle dans le jeu, pas pendant une scène. Il faut une image de jeu entre `son.demarrer()` et `parler()`. Et bloquer `AudioContext` avant le clic sur Jouer, sinon le jeu ouvre sa propre sortie.
- **Il fait jour.** La nuit dépend du lieu et tombe peu à peu. Placer le perso, puis laisser passer cinq secondes de jeu en dessinant.
- **Temps de la vidéo et temps de la scène.** Dans le duel, les ralentis décalent les deux, d'environ 3 s à la fin. `partition.ts` compte en temps de scène. Toujours dire duquel on parle.
- **Les os ne sont pas la peau.** Dans la pose de glissade, les os des pieds sont bien au-dessus des semelles : mesurer dessus fait croire que le perso flotte. `corps.objet(corps.pleins)` donne une peau, puis `getVertexPosition`. Elle n'est pas sous `corps.place`, qui ne contient que les os.
- **Les couleurs changent sur la vraie carte.** Des flaques écrites presque noires sortaient grises. Regarder l'image finale, pas le nuanceur.
- **`waitForFunction` de Playwright s'appuie sur `requestAnimationFrame`.** Une fois la boucle remplacée, lui donner `polling: 100`.
- **Lire la toile tout de suite.** Elle s'efface après l'image : la recopier dans la foulée de `dessiner()`.
- **Vidéo noire au contrôle.** Un serveur qui ne répond pas aux demandes partielles (`Range`) empêche de se déplacer dans la vidéo. `pageDeVideos` s'en charge.
- **20 Mio au plus** pour un fichier envoyé dans l'app depuis le PC. Au-delà, il ne se voit que sur le PC.
- **Des mesures qui ne trouvent rien.** Un compte à zéro peut venir de la mesure : vérifier qu'elle a bien vu des sommets, des images ou des objets avant d'annoncer que tout va bien.
- **Chemins de fichiers du jeu.** `filmer-duel.mjs` lit `toit-du-parking.ts`, `modeles.ts`, `fibres.ts` et `pieux.ts` dans `src/`. Si l'un d'eux bouge, corriger l'import.
- **Tout refermer.** Les scripts ferment leur navigateur et leur serveur, même en cas d'erreur. Si l'un est tué en route, chercher un `chrome.exe` dont la ligne de commande contient `playwright`, et ne pas toucher aux autres.

## Ce que `filmer-duel.mjs` vérifie en passant

Son résumé donne `dedans` (ce qui entre dans une voiture ou dans la cage d'escalier, de quand à quand et de combien), `teintes` (la couleur de l'encre au sol, et celle du toit à côté) et `sonCrete` (au-dessus de 1, le son sature). Attendus : le premier perso contre la camionnette de 43,2 à 44 s, le deuxième et les débris dans la cage à partir de 35,7 s. Les flaques à plat ne sont pas testées.

Les hauteurs de semelles et les regards sont à côté de la vidéo, dans `.semelles.json` et `.regards.json`.

Les instants des gros plans (`serie`, `zoom`) sont écrits en dur dans chaque script : les adapter à ce qu'on veut vérifier.
