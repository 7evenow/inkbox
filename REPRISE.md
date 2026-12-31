# Reprendre Inkbox

État au **28 décembre 2026**. Le travail passe à un nouveau compte Claude : les conversations, le dossier partagé du projet et les versions d'essai de l'ancien compte ne suivent pas. Tout ce qu'il faut est dans ce dépôt.

## Où est le code

Le jeu public (https://7evenow.github.io/inkbox/) est construit depuis `main`, qui contient tout ce qui a été mis en ligne au 28 décembre :

- la ville, les deux persos et leur combat ;
- la cinématique de la balade (PR 22) ;
- la cinématique du duel sur le toit du parking (PR 23) ;
- le combat de boss, phases 1 et 2, avec les animations de coups reçus (PR 26, qui reprend la PR 24) ;
- la cage d'escalier du parking jusqu'au sol, cassée pour de bon après la scène (avec la camionnette), et le boss qui se replie vers le milieu du toit (28 décembre au soir, à sa demande) ;
- la mue, la phase 3 du boss et son final en cinématique à touches (PR 31, 29 décembre) ;
- la scène du toit qui part toute seule dès qu'on entre dans la boîte au-dessus du parking, même en vol (PR 30, 29 décembre, à sa demande) ;
- la cinématique de fuite, qui enchaîne sur le final : il rassemble son encre, promet de revenir et file dans la cage d'escalier (29 décembre, à sa demande) ;
- la zone « LES OBJETS » de la salle d'essai, avec la vraie physique de Rapier (PR 21, 29 décembre, à sa demande).

**Rien d'autre n'est fusionné tant que Théo ne l'a pas demandé.** Pour un nouveau travail, partir de `main`.

| Branche pas fusionnée | Contenu | Où on en est |
| --- | --- | --- |
| `claude/project-thread-gx22t1` | Un corps commun à tous les persos (`sources-perso/commun/`) : une seule peau, de vrais doigts, des os d'aide aux articulations | Corps refait à partir d'un modèle choisi par Théo, accepté le 30 décembre. Le deuxième perso est rhabillé dessus en vraies pièces, avec os et physique des tissus, et textures, **à juger par lui** (ses retours de 10 h 18 et son dessin d'origine sont repris ; manchettes « revers » choisies ; silhouette, pantalon et pans repris le 30 à 10 h 54 ; cuisse ronde et fanions souples refaits à 11 h 10 ; fanions refaits en vraie toile et mollets remis en forme à 12 h, ceux d'avant gardés sur la page pour comparer ; hauteur des brassards en attente de son avis). **Branché dans le jeu sur cette branche le 30 au soir, en version d'essai** : ses gestes sont transposés au chargement (`src/affichage/transposition.ts`), son corps est `src/affichage/corps-commun.ts`. À essayer par Théo avant toute fusion. Ensuite : un autre perso pour valider la méthode, puis tous |
| `claude/project-thread-6172k4` | Essai Blender | Abandonné, ne pas fusionner |

## Le rendu My Hero dans le jeu (31 décembre, PR 41, pas fusionnée)

Le jeu utilise le code et les valeurs de la page des looks ; l'ancien habillage est retiré. Même toit des deux côtés, brouillard et particules éteints : 0,3 niveau d'écart sur 255 en moyenne sur le décor. En attente de son essai. **Pas vérifié** : la fluidité sur sa machine, le son, la manette.

## En ligne, mais encore à juger

- **Les objets (Rapier)** : à essayer par lui, il choisira ce qu'on emmène dans la ville. La fluidité chez lui n'est pas mesurée.
- **Phase 2 du boss** : mise en ligne à sa demande, sans retour détaillé après les derniers changements.
- **Animations de coups reçus** : « C'est pas mal, on garde pour l'instant ». La caméra se cache encore si on recule soi-même dos à la cage d'escalier.
- **Scène du toit** : les répliques (écrites par Claude) et le mélange du son.
- **Cinématique de fuite** : « on va dire que c'est OK », mais la caméra « en fait un peu beaucoup ». À calmer plus tard, en gardant le dynamisme.
- **Pas vérifié sur le boss** : le rendu sur une vraie carte graphique, le son, le ressenti à la manette.

## La suite, dans l'ordre

1. Recueillir les retours de Théo sur la phase 2 du boss, et corriger.
2. La mue, la phase 3 et le final sont en ligne : recueillir ses retours (voir `.claude/skills/inkbox-boss/SKILL.md`).
3. Refaire les animations du tir à distance (L2).
4. Une fois le boss validé, compléter la fiche `inkbox-boss` avec ce qu'on aura appris : il veut des skills pour faire les suivants.

Les autres idées en attente sont dans `CONSIGNES.md`. Les techniques de rendu qu'il veut pour plus tard (instancing, vent, particules, lumière, caméra) sont dans `IDEES-RENDU.md`.

## Versions d'essai

Théo joue sur des pages privées publiées depuis le compte Claude : elles ne passent pas au nouveau compte. Pour en refaire une : `npm run build` sur la branche à essayer, puis publier tout `dist/` comme page privée (un artifact) et lui donner le lien. Pour le boss, voir « Essayer sans refaire la cinématique » dans sa fiche. Le raccourci vers la phase 2 (touche 2 ou ², ou les deux sticks enfoncés) n'existait que dans la version d'essai : il n'est pas sur `main`.

## Son PC

Windows, carte graphique AMD, clavier AZERTY et manette. Le dossier relié au projet : `Documents\jeu`. On y trouve les vidéos des scènes en 1080p, le générateur d'images local (`generateur-images\`, avec son `LISEZMOI.md`) et ses dessins de référence produits. `essai-blender\` ne sert plus.

Les vidéos pour lui se filment **avec sa carte graphique**, pas en rendu logiciel dans le cloud : voir `.claude/skills/inkbox-tournage/SKILL.md`.

## Ce qui a été sauvé du dossier partagé

`outils/essai/` (planches d'images, comparaisons, contrôle de la version construite ; les chemins supposent une copie dans `/tmp/essai`) et `outils/tournage/` (filmer et mesurer sur son PC, avec son `LISEZMOI.md`).
