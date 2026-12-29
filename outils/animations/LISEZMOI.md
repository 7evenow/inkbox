# L'éditeur d'animations de base

Une page à part du jeu : on choisit un perso et une animation, on tire sa main, son pied, son coude, son genou ou son bassin, et la correction vaut partout où l'animation est jouée.

```sh
npx vite build -c outils/animations/vite.config.ts   # la page, dans dist-animations/
```

## Le trajet d'une correction

1. Théo corrige dans la page. Elle garde chaque animation changée dans sa base (`animations/<groupe>-<nom>`) : `{ groupe, anim, correction (JSON), depuis, quand }`.
2. « Envoyer à Claude » écrit dans la discussion qui a publié la page.
3. Claude lit la collection `animations` et met chaque `correction` sous la clé `anim` dans le fichier du groupe (`FICHIERS`, dans `catalogue.ts`), en remplaçant ce qui y était. Une correction `{}` retire la clé.
4. `npm run verifier`, reconstruire la page, la republier. Le brouillon intégré s'oublie tout seul : il est égal à ce qu'a le jeu.

## Ce qu'est une correction

`src/affichage/corrections.ts`. Des rotations ajoutées par-dessus l'animation d'origine, dans le repère de l'os du dessus, et un déplacement du bassin. Elles valent à un instant (`points`, avec leur temps d'arrivée et de départ) ou partout (`toute`). Le `.glb` ne change pas : le jeu écrit la correction dans les pistes à la lecture (`moule.ts`).

À savoir : reconstruire un modèle depuis `sources-perso/` garde les corrections par-dessus. Si l'on refait une animation en Python, enlever sa correction.

Les poses retouchées des cinématiques se posent par-dessus l'animation corrigée : la page dit dans quelles scènes elle sert.

## Ranger et choisir

La liste et « Voir en images » viennent de `outils/catalogue/`, partagé avec l'éditeur de cinématiques : le perso d'abord,
puis la catégorie. `partage.ts` dit quels gestes servent à plusieurs (marque « commun »), d'après les tables du jeu.
