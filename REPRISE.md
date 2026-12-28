# Reprendre Inkbox

État au **28 décembre 2026**. Le travail passe à un nouveau compte Claude : les conversations, le dossier partagé du projet et les versions d'essai de l'ancien compte ne suivent pas. Tout ce qu'il faut est dans ce dépôt.

## Où est le code

Le jeu public (https://7evenow.github.io/inkbox/) est construit depuis `main`. **Rien ci-dessous n'est fusionné tant que Théo ne l'a pas demandé.**

| Branche | Contenu | Où on en est |
| --- | --- | --- |
| `main` | Ville, deux persos, combat, première cinématique (PR 22) | En ligne |
| `claude/project-thread-caov0p` (PR 23) | Cinématique du duel sur le toit du parking | Faite et filmée. Attend son accord |
| `claude/project-thread-rv3g4u` | Combat de boss. Contient la PR 23 et les animations de coups reçus | Phase 1 validée. Phase 2 retravaillée et mise en version d'essai, **pas encore validée**. Phase 3 et fin à faire |
| `claude/project-thread-hwsl78` (PR 24) | Animations quand on encaisse un coup | « C'est pas mal, on garde pour l'instant ». La PR 24 s'affiche « fusionnée » parce que son travail est entré dans la branche du boss, **pas dans `main`**. Le dernier correctif (`cc92abb`, caméra près de la cage d'escalier et relevé qui traversait le sol) n'était pas encore dans la branche du boss le 28 à 19 h 55 UTC : la fusionner dedans. Reste à la jouer à la manette, et la caméra se cache encore si on recule soi-même dos à la cage d'escalier |
| `claude/project-thread-i5aa6p` (PR 21) | Zone d'essai de physique avec Rapier | Mise de côté, son avis attendu |
| `claude/project-thread-6172k4` | Essai Blender | Abandonné, ne pas fusionner |

Pour voir ce qui manque entre deux branches : `git log --oneline A..B`.

**Fusionner.** La branche du boss contient la PR 23 : la fusionner met en ligne la scène et le combat. Fusionner la seule PR 23 met en ligne la scène sans le combat. `PASSATION.md` peut entrer en conflit : garder les deux paragraphes.

## La suite, dans l'ordre

1. Recueillir les retours de Théo sur la phase 2 du boss, et corriger.
2. La transition vers la phase 3, la phase 3, la fin (plan dans `.claude/skills/inkbox-boss/SKILL.md`).
3. Refaire les animations du tir à distance.
4. Une fois le boss validé, compléter la fiche `inkbox-boss` avec ce qu'on aura appris : il veut des skills pour faire les suivants.
5. Mettre en ligne ce qu'il accepte.

En attente de sa réponse aussi : la mise en ligne de la scène du toit, ses répliques et le mélange du son ; la zone Rapier. Les autres idées en attente sont dans `CONSIGNES.md`.

## Versions d'essai

Théo joue sur des pages privées publiées depuis le compte Claude : elles ne passent pas au nouveau compte. Pour en refaire une : `npm run build` sur la branche à essayer, puis publier tout `dist/` comme page privée (un artifact) et lui donner le lien. Pour le boss, voir « Essayer sans refaire la cinématique » dans sa fiche. Dans la version d'essai de la phase 2, la touche 2 (ou ²), ou les deux sticks enfoncés à la manette, sautent à la phase 2.

## Son PC

Windows, carte graphique AMD, clavier AZERTY et manette. Le dossier relié au projet : `Documents\jeu`. On y trouve les vidéos des scènes en 1080p, le générateur d'images local (`generateur-images\`, avec son `LISEZMOI.md`) et ses dessins de référence produits. `essai-blender\` ne sert plus.

Les vidéos pour lui se filment **avec sa carte graphique**, pas en rendu logiciel dans le cloud : voir `.claude/skills/inkbox-tournage/SKILL.md`.

## Ce qui a été sauvé du dossier partagé

`outils/essai/` (planches d'images, comparaisons, contrôle de la version construite ; les chemins supposent une copie dans `/tmp/essai`) et `outils/tournage/` (filmer et mesurer sur son PC, avec son `LISEZMOI.md`).
