# Les voitures

Huit modèles, dessinés par du code : `r34`, `supra`, `sportive`, `kangoo`, `citadine`, `berline`, `taxi`, `van`. Ils rappellent de vraies voitures par leur silhouette, sans logo, sans marque, sans vrai nom affiché.

- `tole.ts` : la forme. Une **coque** se décrit par quelques lignes (nez, arrière, largeur, hauteurs), que `former` transforme en tôle lisse. `decouper` prend le morceau de tôle qui tombe dans un dessin, vu de face, de côté, de dos ou de dessus : c'est ainsi que se posent vitres, phares, portières. `percer` ouvre les ailes pour les roues.
- `atelier.ts` : l'assemblage. `chassis` (caisse, habitacle, roues), `panneau`, `feu` (rouge, s'allume au freinage), `lame` (aileron), `galet`, `pot`, `bloc`.
- `garage.ts` : la liste, les couleurs de chaque modèle, et `peindre`.
- La place qu'elles prennent et leur rareté : `src/simulation/rue/modeles.ts`. `tests/voitures.test.ts` vérifie que l'image et le solide ont la même taille.

Ajouter un modèle : un fichier ici, une ligne dans `modeles.ts`, une dans `garage.ts`. On ne décrit que le côté gauche (x positif), l'autre est son miroir. Repère : +z devant, le sol à y = 0. Rester sous 4,60 m de long et 1,90 m de large : la route est tracée pour ça.
