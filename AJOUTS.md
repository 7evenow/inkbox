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
| Normal map (relief) | [jeu] textures du décor avec relief (`textures.ts`). [à construire] pour les persos |
| Rugosité, métal | [jeu] devinés par famille dans le rendu My Hero. [à construire] comme donnée de la matière |
| Occlusion, si les creux le demandent | [jeu] calculée à l'image (`affichage/heros`) |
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
- État : [jeu] les mèches qui ont des os et un `Brin` prennent le vent (`brise` du brin, force dans `affichage/heros/effets.ts`). [à construire] la carte de poids, pour les tissus et les feuillages.

## Une source de lumière

**Toutes les sources suivent la logique du lampadaire**, chacune avec sa couleur (lampes, fenêtres, néons, pouvoirs) :
- la lumière baisse en continu, sans paliers ni cercle au sol ;
- les ombres partent à l'opposé de la source ;
- le bord est doux, l'ombre nette au contact puis plus floue en s'éloignant ;
- ombres complètes pour les sources proches du perso seulement, une lumière douce sans ombre pour les autres (coût).

État : [jeu] chaque `Lampe` éclaire et ses ombres partent d'elle ; avec le rendu My Hero la lumière baisse presque sans marches, les bords sont plus doux et les fenêtres allumées éclairent le mur autour d'elles.

Seules les vraies sources brillent : fenêtres, lampes, vrais néons, effets. Pas l'enseigne Inkbox au-delà de sa légère lueur, ni les surfaces orange.

## Des particules (un pouvoir, une scène)

- Nombre et taille réglés **par scène et par pouvoir**, jamais un seul réglage pour tout le jeu.
- Beaucoup à la fois : sur la carte graphique, avec `Volee`. [jeu]
- Garder les formes validées : encre liquide, étoiles et éclats.

## La référence du rendu My Hero

Les réglages de Théo, copiés depuis la page des looks le 30 décembre 2026, à l'heure **10 h 30** de la page. Tels quels :

```text
Effets My Hero (10 h 30)
Ombres de la lampe : Largeur de la flaque 90 %
Ombres douces : Douceur 100 %
Occlusion ambiante : Force 100 %, Largeur 80 %
Tone mapping : Force 100 %, N'agit qu'au-dessus de 72 % de clarté, Exposition 100 %
Étalonnage : Chaud et froid 100 %, Couleur 112 %, Contraste 30 %
Bloom des sources : Force 95 %, Étendue 190 %
Brouillard en volume : Densité 100 %, Hauteur de la nappe 120 %, Commence à 0 m, Sous le réverbère (la nuit) 110 %
Profondeur de champ : Flou 20 %, Zone nette 50 %
Particules : Nombre 300, Taille 80 %, Part de pétales 10 %
Matières PBR : Force des reflets 20 %
Bruit procédural : Force 40 %, Taille des motifs 100 %
Illumination globale : Force 100 %
```

- Ces valeurs sont celles de la page des looks. Elles sont dans le jeu, avec un interrupteur par effet, dans `src/affichage/heros/effets.ts`. Une différence : le brouillard est à 35 % au lieu de 100 %, et son voile s'arrête à 48 m, sinon la ville ouverte disparaît dedans.
- Plus tard, le joueur pourra couper ou régler chaque effet, avec des presets maximum, moyen et faible (voir `IDEES-RENDU.md`).
- À l'oral, il les a appelées des réglages d'exemple : elles peuvent encore bouger.
- Les **particules** ne valent que pour cette scène.
- Le **vent** : allumé dans le jeu, fort sur les couettes, léger sur les côtés et la nuque, presque rien sur la frange.
- L'étalonnage devra changer avec l'heure et le temps qu'il fait.
- Il veut tout avec parcimonie, dans des aplats façon My Hero.
