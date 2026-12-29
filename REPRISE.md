# Reprendre Inkbox

État au **28 décembre 2026**. Le travail passe à un nouveau compte Claude : les conversations, le dossier partagé du projet et les versions d'essai de l'ancien compte ne suivent pas. Tout ce qu'il faut est dans ce dépôt.

## Où est le code

Le jeu public (https://7evenow.github.io/inkbox/) est construit depuis `main`, qui contient tout ce qui a été mis en ligne au 28 décembre :

- la ville, les deux persos et leur combat ;
- la cinématique de la balade (PR 22) ;
- la cinématique du duel sur le toit du parking (PR 23) ;
- le combat de boss, phases 1 et 2, avec les animations de coups reçus (PR 26, qui reprend la PR 24) ;
- la cage d'escalier du parking jusqu'au sol, cassée pour de bon après la scène (avec la camionnette), et le boss qui se replie vers le milieu du toit (28 décembre au soir, à sa demande).

**Rien d'autre n'est fusionné tant que Théo ne l'a pas demandé.** Pour un nouveau travail, partir de `main`.

| Branche pas fusionnée | Contenu | Où on en est |
| --- | --- | --- |
| `claude/project-thread-m0kfxy` | La phase 3 du boss au complet (encre en rond, voitures, doubles, pluie d'encre, final en cinématique à touches). Contient la mue (9uqecz) | Théo, 29 décembre, sur le final filmé d'une seule prise façon Spider-Man : « c'est vraiment mieux ». Ses trois défauts sont repris (le boss ne revient plus en glissant, elle ne se déplace en l'air que par ses explosions, elle est vraiment projetée puis reçoit la voiture) : essai envoyé, avis attendu. La suite : la fiche `inkbox-boss` |
| `claude/project-thread-i5aa6p` (PR 21) | Zone d'essai de physique avec Rapier | Pas validée, son avis attendu |
| `claude/project-thread-6172k4` | Essai Blender | Abandonné, ne pas fusionner |

## En ligne, mais encore à juger

- **Phase 2 du boss** : mise en ligne à sa demande, sans retour détaillé après les derniers changements.
- **Animations de coups reçus** : « C'est pas mal, on garde pour l'instant ». La caméra se cache encore si on recule soi-même dos à la cage d'escalier.
- **Scène du toit** : les répliques (écrites par Claude) et le mélange du son.
- **Pas vérifié sur le boss** : le rendu sur une vraie carte graphique, le son, le ressenti à la manette.

## La suite, dans l'ordre

1. Recueillir les retours de Théo sur la phase 2 du boss, et corriger.
2. La scène de transition vers la phase 3, la phase 3 et la fin : rien n'est commencé, à la fin de la phase 2 le boss se replie (plan dans `.claude/skills/inkbox-boss/SKILL.md`).
3. Refaire les animations du tir à distance (L2).
4. Une fois le boss validé, compléter la fiche `inkbox-boss` avec ce qu'on aura appris : il veut des skills pour faire les suivants.

Les autres idées en attente sont dans `CONSIGNES.md`.

## Versions d'essai

Théo joue sur des pages privées publiées depuis le compte Claude : elles ne passent pas au nouveau compte. Pour en refaire une : `npm run build` sur la branche à essayer, puis publier tout `dist/` comme page privée (un artifact) et lui donner le lien. Pour le boss, voir « Essayer sans refaire la cinématique » dans sa fiche. Le raccourci vers la phase 2 (touche 2 ou ², ou les deux sticks enfoncés) n'existait que dans la version d'essai : il n'est pas sur `main`.

## Son PC

Windows, carte graphique AMD, clavier AZERTY et manette. Le dossier relié au projet : `Documents\jeu`. On y trouve les vidéos des scènes en 1080p, le générateur d'images local (`generateur-images\`, avec son `LISEZMOI.md`) et ses dessins de référence produits. `essai-blender\` ne sert plus.

Les vidéos pour lui se filment **avec sa carte graphique**, pas en rendu logiciel dans le cloud : voir `.claude/skills/inkbox-tournage/SKILL.md`.

## Ce qui a été sauvé du dossier partagé

`outils/essai/` (planches d'images, comparaisons, contrôle de la version construite ; les chemins supposent une copie dans `/tmp/essai`) et `outils/tournage/` (filmer et mesurer sur son PC, avec son `LISEZMOI.md`).
