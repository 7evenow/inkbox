# À préparer à chaque ajout

Théo, 30 décembre 2026 : pour chaque nouvel objet, texture ou personnage, « les normal maps, les trucs de poids [...] il va falloir garder en mémoire et les faire ».

**Règle** : avant d'ajouter quoi que ce soit à l'image, passer par la liste de son type. Dans la réponse à Théo, dire ce qui est prêt et ce que le jeu ne sait pas encore lire.

Trois états, à vérifier dans le code avant de s'y fier (la liste date du 30 décembre) :
- **[jeu]** : existe sur `main` ;
- **[essai]** : seulement sur une branche pas fusionnée ou sur la page des looks ;
- **[à construire]** : rien ne le lit encore.

## Une matière, une texture

| À préparer | État |
| --- | --- |
| Couleur **sans lumière ni ombre peintes** dedans | [jeu] deux tons par matière, au soleil et à l'ombre (`palette.ts`, `teintes.ts` d'un perso) |
| Normal map (relief) | [essai] textures du décor avec relief (`textures.ts`, branches `l1616h` et `9wdxe6`). [à construire] pour les persos |
| Rugosité, métal | [essai] devinés par famille dans le look My Hero. [à construire] comme donnée de la matière |
| Occlusion, si les creux le demandent | [essai] calculée à l'image sur la page des looks |
| Ce qui émet de la lumière | [jeu] les matières `neon…`, et l'alpha « brille » de l'image |

Proposition pour les aplats : une seule valeur de rugosité et de métal par matière, une carte seulement si la matière varie. PBR léger, surtout les métaux et les vêtements.

Une carte que le jeu ne lit pas encore reste avec les sources (`sources-perso/`), pas dans le `.glb` : le jeu ne doit pas s'alourdir pour rien.

## Un objet, un morceau de décor

- [ ] Matière existante si possible ; sinon ses deux tons dans `palette.ts`. [jeu]
- [ ] Son `numero` de pièce, pour le trait à l'encre. [jeu]
- [ ] Sa collision (`role`) : ce qui est seulement du décor n'arrête personne. [jeu]
- [ ] Beaucoup de copies : penser à l'instancing (voir `IDEES-RENDU.md`). [à construire] pour la ville
- [ ] Feuillage, linge, toile, câble : **poids de vent** (ci-dessous). [à construire]
- [ ] S'il éclaire : une `Lampe`, et la règle de la lumière. [jeu]

## Un personnage

- [ ] Ce que demande `src/persos/LISEZMOI.md` : squelette commun, `teintes.ts`, fiche. [jeu]
- [ ] Les cartes de ses matières (tableau du haut).
- [ ] Mèches, couettes, pans : des os à lui et `Brins`, qui les font traîner [jeu] ; les pans en vraie toile (`toile.ts`) [essai, branche `gx22t1`].
- [ ] **Poids de vent** sur les cheveux et les tissus. [à construire]

## Le vent

Une **carte de poids** : zéro à la racine (là où ça tient), de plus en plus fort vers la pointe. Cheveux, tissus, feuillages.
- Cheveux : couettes et cheveux de derrière souples, mèches courtes du dessus presque fixes.
- Tout ce qui n'est pas censé bouger reste à zéro, sinon tout ondule comme une vague.
- Le déplacement vaut aussi pour le trait et les ombres.
- État : [essai] la page des looks fait plier les cheveux selon leur distance à la tête, sans carte. [à construire] la carte elle-même, et sa lecture par le jeu.

## Une source de lumière

**Toutes les sources suivent la logique du lampadaire**, chacune avec sa couleur (lampes, fenêtres, néons, pouvoirs) :
- la lumière baisse en continu, sans paliers ni cercle au sol ;
- les ombres partent à l'opposé de la source ;
- le bord est doux, l'ombre nette au contact puis plus floue en s'éloignant ;
- ombres complètes pour les sources proches du perso seulement, une lumière douce sans ombre pour les autres (coût).

État : [jeu] chaque `Lampe` éclaire et ses ombres partent d'elle, mais il reste un léger cercle au sol et les ombres ne s'adoucissent pas. [essai] lumière continue et ombres douces sur la page des looks.

Seules les vraies sources brillent : fenêtres, lampes, vrais néons, effets. Pas l'enseigne Inkbox au-delà de sa légère lueur, ni les surfaces orange.

## Des particules (un pouvoir, une scène)

- Nombre et taille réglés **par scène et par pouvoir**, jamais un seul réglage pour tout le jeu.
- Beaucoup à la fois : sur la carte graphique, avec `Volee`. [jeu]
- Garder les formes validées : encre liquide, étoiles et éclats.

## Ses goûts, à confirmer

Dits pendant l'appel vocal du 30 décembre, en essayant la page des looks. Les réglages exacts viendront de son bouton « Copier mes réglages ». Aucun n'est un feu vert pour les mettre dans le jeu.

- Tout avec parcimonie, dans des aplats façon My Hero.
- À garder : occlusion ambiante, étalonnage (qui change avec l'heure et le temps qu'il fait), bloom, brouillard en volume (intensité et zones réglables), ombres de la lampe, ombres douces, illumination globale simplifiée.
- Profondeur de champ : flou à 20, zone nette à 50.
- PBR léger ; bruit très discret.
- Tone mapping : en suspens, il fond les textures ensemble.
