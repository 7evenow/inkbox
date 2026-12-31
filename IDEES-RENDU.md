# Idées de rendu pour plus tard

Liste dictée par Théo le 30 décembre 2026. Le soir même, la liste a commencé à s'essayer sur la page des looks (branche `9wdxe6`), puis il a demandé d'intégrer au jeu les effets essayés sur cette page. Ce qu'il faut préparer à chaque ajout est dans `AJOUTS.md`. Ce fichier dit ce que le jeu a déjà, ce que chaque idée apporterait et ce à quoi faire attention.

État des lieux lu dans le code de `main` (30610b0) et des branches pas encore fusionnées : `9wdxe6` (page des looks, textures, effets), `gx22t1` (corps commun, toile). Rien n'a été mesuré sur la carte graphique de Théo : les coûts sont des estimations. Le mobile ne compte pas.

## La liste

1. Instancing (le GPU dessine beaucoup de copies d'un coup)
2. Vent dans les vertex shaders
3. Particules calculées par la carte graphique
4. Tone mapping
5. Étalonnage des couleurs
6. Illumination globale
7. Bloom sur ce qui émet de la lumière
8. Brouillard volumétrique
9. Profondeur de champ
10. Amortissement de la caméra

## Plus tard : des réglages de rendu pour le joueur

Demandé par Théo le 30 décembre 2026, **à faire plus tard** :

- dans les paramètres du jeu, le joueur peut désactiver ou régler les effets, un réglage par effet ;
- des presets tout faits : **maximum, moyen, faible**.

Comme le joueur pourra alléger l'image, le coût sur sa propre machine n'est pas un frein pour intégrer les effets maintenant. En intégrant un effet, garder de quoi le couper séparément.

## Comment l'image se fait aujourd'hui (à connaître avant tout)

- Depuis le 31 décembre : `affichage/rendu.ts` fait une passe de couleurs brutes et une passe de données, puis `affichage/heros/` pose les ombres, la lumière, le trait et tous les effets de My Hero. Les lignes plus bas qui parlent de `composition`, `lissage`, `nuit` ou `halos` décrivent l'ancien rendu, retiré.
- Tous les nuanceurs sont écrits à la main (GLSL 3, `ShaderMaterial`), sur `WebGLRenderer`.
- `WebGPURenderer` de three.js n'accepte pas les `ShaderMaterial` : passer au WebGPU voudrait dire réécrire tous les nuanceurs en TSL.
- Le jour : images en 8 bits, les couleurs écrites dans le code sont celles qu'on voit, sans conversion.
- La nuit (`nuit.ts`) : images en demi-flottants, avec déjà une courbe d'exposition, un débordement des lumières, des halos dans la brume et des reflets mouillés.
- L'alpha de l'image de couleur dit déjà **ce qui brille** (`brille = 1 - alpha` dans `nuit.frag.glsl`).

## 1. Instancing

**Déjà en instancing** : seulement `persos/deuxieme/affichage/volee.ts`, c'est-à-dire ses étoiles (560 places), débris (90), rayons (80), brûlures (48), chocs (24), et les halos sur `9wdxe6`.

**La ville** n'en a pas besoin pour être rapide : `morceaux.ts` et `decor.ts` fondent tout un carré de 64 m en une seule forme, donc un seul dessin par passe. Les fenêtres sont peintes par le nuanceur, pas modélisées : l'instancing ne leur apporterait rien.

**Ce qui se répète** (grand quartier et quartier réunis, 42 567 éléments) :

| Quoi | Combien | Gain à attendre |
| --- | --- | --- |
| Arbres (8 pièces chacun) | 75 | Faible tant qu'ils ne sont pas plus nombreux |
| Lampadaires (5 pièces) | environ 130 | Faible |
| Bancs (4 pièces) | 38 | Nul |
| Voitures (11 dans les rues) | 3 à 5 dessins chacune | Moyen : même modèle et même couleur partagent déjà leur forme |
| Passants (20 et le commerçant) | 4 dessins chacun | Le plus gros poste, mais le plus dur : corps animés, tous différents |

**Où ça vaudra le coup** : quand on voudra **beaucoup plus** de choses (feuilles, herbe, détritus, foule, mobilier de rue dense), et pour préparer les morceaux de ville plus vite, avec moins de mémoire.

**Attention**
- Le trait à l'encre sépare les pièces par leur `numero`, et la brume lit le milieu de chaque élément (`loin`) : il faudra les donner par instance.
- Le même décalage d'instance doit passer dans toutes les passes : aplats, trait, ombre du soleil, ombres des lampes.
- Une `InstancedMesh` par carré de ville, sinon on perd le tri de ce qui est hors de l'image.

## 2. Vent dans les vertex shaders

**Ce qui bouge déjà**, calculé par le processeur :
- cheveux et vêtements des persos (`affichage/brins.ts`, `criniere.ts`, `souplesse.ts`) ;
- les pans en vraie toile du nouveau corps, avec un vecteur `vent` et des rafales (`affichage/toile.ts`, branche `gx22t1`) ;
- les drapeaux des bandes, qui tournent un peu autour du mât (`affichage/rue/coins.ts`) ;
- la pluie, qui est un effet d'écran.

**Aucun nuanceur ne fait bouger le décor** : la ville est immobile.

**Candidats** : feuillages des arbres, linge sur les fils, stores et toiles du marché, câbles à lanternes, enseignes en drapeau.

**L'instancing n'est pas obligatoire** : le milieu de chaque élément est déjà dans `loin`, il peut donner la phase. Il faut en plus un poids de vent par sommet (0 au pied, 1 en haut), à ajouter dans `Ebauche`. Avec l'instancing, la phase et la force se donnent par instance.

**Attention**
- Même déplacement dans les aplats, le trait et les ombres, sinon le contour et l'ombre restent en place.
- Les câbles se saisissent et les stores ont une collision : ce qu'on touche doit à peine bouger.
- Un seul vent pour tout (nuanceurs, toile, brins, particules), pour qu'ils soufflent dans le même sens.

## 3. Particules calculées par la carte graphique

| Particules | Fichier | Aujourd'hui |
| --- | --- | --- |
| Étoiles, débris, rayons, chocs, brûlures, fumée du deuxième | `volee.ts`, `etoiles.ts`, `gerbes.ts` | **Déjà sur la carte** : le jeu n'écrit que la naissance |
| Poussière (48 nuages de 3 boules) | `affichage/poussiere.ts` | Processeur, tous les sommets réécrits à chaque image |
| Éclaboussures (220 gouttes, 14 ronds) | `affichage/eclaboussures.ts` | Processeur |
| Gouttes d'encre du premier (96) | `premier/affichage/gouttes.ts` | Processeur |
| Coulées, flaques, jets, filets d'encre | `premier/affichage/` | Processeur : ce sont des surfaces liquides, pas des particules |

**À passer sur `Volee`** si on veut en montrer beaucoup plus : éclaboussures, puis gouttes d'encre, puis poussière. La méthode existe déjà dans le jeu. Ce qui rebondit ou s'écrase sur un sol calcule ce sol à la naissance (`debris.ts` le fait).

**Attention** : garder les formes validées (encre liquide noire, étoiles et éclats), pas des petites boules.

## 4 et 5. Tone mapping et étalonnage (à régler ensemble)

**Déjà là**
- Nuit : courbe `1 - exp(-lumière × 1,35)` (`developper` dans `mouille.glsl`). Le jour la traverse sans changer.
- Couleurs : deux tons par matière (`palette.ts`), un passage crépuscule entre jour et nuit (`nuit.frag.glsl`), la ville qui s'assombrit vers le violet pendant un gros pouvoir, la teinte d'orage du boss.
- Page des looks (`9wdxe6`, `outils/looks/looks.js`) : une heure de 0 à 24 h, avec la lumière dorée du soir et la nuit posées après le rendu (« un noir reste noir »).

**Ce qu'un tone mapping changerait** : les explosions et les lampes pourraient monter très haut sans devenir des aplats blancs. De jour, il faudrait passer l'image en demi-flottants.

**Ce qu'un étalonnage par moment apporterait** : une ambiance propre au matin, au midi, au soir, à la nuit et aux grosses attaques, réglée à un seul endroit.

**Attention**
- Les courbes toutes faites (ACES, AgX) ternissent les aplats francs. Préférer une courbe maison qui laisse tout ce qui est sous environ 0,8 **exactement** tel quel, et n'écrase que le haut.
- Théo a déjà rejeté un rendu où les noirs devenaient gris : vérifier le noir pur à chaque moment de la journée.
- À juger d'abord sur la page des looks.

## 6. Illumination globale

**Déjà là**
- Le ton d'ombre de chaque matière fait office de lumière ambiante (jour).
- Nuit : une lueur de ville plus froide en haut qu'en bas, et « un peu de la lumière de chaque lampe rebondit partout autour d'elle, même dans les ombres ».
- Page des looks : ambiance ciel et sol, avec creux assombris.

**Pistes, de la moins chère à la plus chère**
1. **Rebond simplifié** : le sol et les murs voisins teintent un peu les persos et le bas des façades. Couleur du sol sous chacun, lue dans la ville. Recommandé pour le style anime.
2. **Sondes par zone** ou lumière précalculée : beau et peu coûteux à l'image, mais l'heure change (jour et nuit dans le jeu, 24 h sur la page des looks). Il faudrait précalculer plusieurs heures et mélanger, et refaire le calcul quand la ville change ou se casse (la cage d'escalier).
3. **Calcul en temps réel à l'écran** (SSGI) : cher en navigateur, bruité, et il ne voit que ce qui est à l'image. Peu adapté à des aplats.

## 7. Bloom sur ce qui émet de la lumière

**Déjà là**
- Nuit : 4 passes en petit (`lueur.frag.glsl`), qui gardent ce qui dépasse 0,75 puis l'étalent. Les halos des lampes dans la brume s'y ajoutent.
- `9wdxe6` : halos ronds autour des éclats du deuxième (`halos.ts`).
- Jour : rien de général.

**Ce qu'un vrai bloom apporterait** : chaque source rayonne selon sa force, de jour aussi, au lieu d'un seuil sur la luminosité. Le masque existe déjà (l'alpha « brille »).

**Règle de Théo** : seules les vraies sources brillent (fenêtres, lampes, vrais néons, effets). Pas l'enseigne Inkbox au-delà de sa légère lueur, pas les surfaces orange. Donc partir du masque, pas d'un seuil de luminosité : de nuit, une surface claire très éclairée peut aujourd'hui déborder.

## 8. Brouillard volumétrique

**Déjà là**
- Brume de distance (chaque élément pâlit avec l'éloignement) et brume de hauteur.
- Nuit : une brume plus épaisse près du sol, qui avance par nappes, et le halo de chaque lampe calculé dans l'air (`halos.frag.glsl`, à un quart de la taille de l'image). C'est déjà du volumétrique, sans cônes ni ombres.

**Version anime, peu coûteuse** : des cônes de lumière sous les lampadaires (la direction de chaque lampe est déjà connue), et des nappes plus dessinées, en aplats.

**Version complète** (l'air parcouru pas à pas, avec les ombres) : la plus chère, à éviter tant qu'on n'a pas mesuré chez lui.

## 9. Profondeur de champ

**Déjà là** : rien dans le jeu ni dans les cinématiques. Un look de la page des looks en a une (flou selon la distance, le perso net).

**Où** : cinématiques et gros coups, pour détacher le perso. Pas en combat libre ni en course : le flou gêne la lecture et cache les annonces d'attaque.

**Attention** : les contours sont posés après les couleurs. Flouter après la composition, en tenant compte de la profondeur, pour qu'un trait net ne borde pas une forme floue et que le flou du fond ne bave pas sur le perso.

## 10. Amortissement de la caméra

**Fait (31 décembre)** dans `affichage/camera.ts`. Les changements partent et se posent en douceur (recul, champ, cadrage, tour de retour derrière lui, lever des yeux, regard vers la voiture que le boss lance), et le résultat ne dépend plus du nombre d'images par seconde. Le réglage « Souplesse » (onglet Caméra) va du plus vif au plus posé, 100 % au départ.

**Directe, exprès** : le regard au stick ou à la souris, la secousse des coups, l'approche devant un mur.

**Hors du curseur, exprès** : le suivi du perso, qui a ses réglages (« Suivi », « Suivi en hauteur »). Plus mou, la caméra passe derrière le bord d'un toit et saute.

**Sensation de vitesse** (demandée le 31 décembre : « une caméra dynamique ») : avec la vitesse, elle recule, élargit le champ, le laisse filer quand il accélère d'un coup, et le décale dans l'image dans les virages. Réglage « Dynamisme », 0 pour l'enlever. Les départs du premier (fouet, fusée) gardent leur propre cadrage (`vitesseSentie` dans les consignes).

**Ce qui reste à faire** : régler au ressenti avec lui (course, saut, combat, visée), manette en main.

## Par quoi commencer (proposition, à discuter avec lui)

1. Vent sur les arbres, le linge et les stores : visible, peu coûteux.
2. Étalonnage et tone mapping, essayés sur la page des looks : ils fixent les couleurs avant le reste.
3. Bloom à partir du masque « brille ».
4. Le reste selon ce qu'il veut voir. L'instancing vient avec le premier besoin de quantité (foule, végétation).
