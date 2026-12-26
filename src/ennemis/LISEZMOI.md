# Les ennemis

Ceux qui s'en prennent aux passants et au héros. Ils sont à part, comme les PNJ, et partagent avec eux les têtes, les yeux, les mèches et une partie des habits.

- `garde-robe.ts` : les **modèles** (colosse, rôdeur, punk, blouson, cagoule), et qui porte quelle arme. Un modèle de plus : une entrée dans `MODELES`.
- `teintes.ts` : leurs couleurs. Le corail est le signe de la bande.
- `gestes.ts` : quel geste pour quelle arme (garde, attaques, blocage), et ce qu'ils font quand ils traînent.
- `ennemi.glb` : les pièces, les armes et les animations, construits par `sources-perso/ennemis/`.

Ils reçoivent en plus tous les gestes des mannequins d'encre : encaisser, tomber, voler, se relever. Les passants reçoivent les leurs, pour ceux qu'ils attrapent.

Le comportement est dans `src/simulation/ennemis/` : une bande traîne, le repère, le nargue, l'encercle, et les derniers s'enfuient. Qui frappe, et quand : `src/simulation/adversaires/menace.ts`. L'agression d'un passant : `src/simulation/rue/agression.ts`.
Où ils se tiennent : `src/ville/bandes.ts`, `src/ville/quartier.ts` et `src/ville/grand-quartier/bandes.ts`.

Pour reconstruire le modèle : voir `sources-perso/ennemis/construire_ennemis.py`.
