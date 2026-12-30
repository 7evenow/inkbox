# Blender sans écran

Blender piloté par script, sans fenêtre. Il sert à regarder un geste de près, de face, de profil et de dos, sans lancer le jeu. Les modèles du jeu se construisent déjà avec lui (`sources-perso/`, module `bpy`).

## Installer, une fois

Blender installé suffit. Sinon le module Python, dans un environnement à part (il lui faut la version de Python qu'il demande, 3.13 pour `bpy` 5.x) :

```sh
python -m venv .venv
.venv/bin/pip install bpy numpy          # Windows : .venv\Scripts\pip
npm install
```

## La planche d'un geste

```sh
python outils/blender/planche.py deuxieme                      # la liste des gestes
python outils/blender/planche.py deuxieme "Crochet lourd"      # planche.png
python outils/blender/planche.py premier Coude --instants 8 --vues face,dos,troisquarts --sortie coude.png
blender -b -P outils/blender/planche.py -- premier Coude       # avec Blender installé
```

Une colonne par instant, une ligne par vue, le sol en trait sombre. Les retouches de l'éditeur sont appliquées.

La carte graphique est prise toute seule (AMD, Nvidia, Apple, Intel) et le script dit laquelle. **Les images pour Théo se font sur son PC.**

## Ce qu'elle ne montre pas

L'allure exacte du jeu (trait, effets, mèches et étoffes qui traînent, encre), le déplacement et la rotation que le jeu ajoute en combat, la tenue du premier autre que celle par défaut sans `--formes`. Pour juger un coup dans son contexte, il faut toujours le jeu.
