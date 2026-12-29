#!/bin/sh
# Construit la version d'essai dans dist/essai : le jeu de main, avec les données enregistrées par les éditeurs.
# De la branche d'essai on ne prend que ces fichiers de données, jamais de code : rien de ce qu'elle contient ne s'exécute.
set -eu
branche=editeur/essai
if git fetch --quiet origin "$branche"; then
  # Ce qu'elle a changé depuis qu'elle s'est séparée de main : ses fichiers plus anciens n'écrasent pas les nouveaux.
  liste=$(node -e 'console.log(require("./outils/depot/fichiers.json").join("\n"))')
  # shellcheck disable=SC2086
  git diff --name-only HEAD...FETCH_HEAD -- $liste | while read -r fichier; do
    git show "FETCH_HEAD:$fichier" > "$fichier"
    echo "essai : $fichier"
  done
else
  echo "Pas de branche d'essai : la version d'essai est celle du jeu."
fi
npx vite build --mode essai --outDir dist/essai --emptyOutDir
