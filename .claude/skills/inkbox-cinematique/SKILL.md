---
name: inkbox-cinematique
description: Créer, animer, corriger et filmer une cinématique d'Inkbox. À lire avant toute scène jouée par le jeu (dialogue, mise en scène, plans de caméra, combat scénarisé).
---

# Faire une cinématique d'Inkbox

Une cinématique est **jouée en direct par le jeu** (persos, ville, pluie, caméra), jamais une vidéo. La vidéo sert seulement à la contrôler et à la montrer à Théo. La scène se passe avec la touche du menu (Start, Tab).

## Les deux qui existent

Lire `src/cinematique/LISEZMOI.md`, puis le code de celle qui ressemble à la demande.

| | La balade (dialogue) | Le duel du toit (dialogue puis combat) |
| --- | --- | --- |
| Le texte et le temps | `src/cinematique/balade.ts` : `REPLIQUES`, `GESTES`, `PLANS`, `FONDUS`, `placer(t)` | `src/cinematique/duel/partition.ts` : `CHEMINS` (places), `JEUX` (animations), `SIGNAUX` (effets), `PLANS` (caméra), `RALENTIS` |
| Ce qui la joue | `cinematique.ts`, `acteur.ts`, `poches.ts`, `appuis.ts` | `duel/duel.ts`, `duel/decor.ts` (décor qui casse puis se répare) |
| Animations | `sources-perso/cine/` → `src/cinematique/gestes.glb` | `sources-perso/duel/` → `src/cinematique/duel/gestes.glb` |
| Se lance | en parlant à un perso (`rendez-vous.ts`, `RENDEZ_VOUS` dans `persos/tous.ts`) | à un endroit (`duel/defi.ts`) |
| Branche au 28/12/2026 | `main` | `claude/project-thread-caov0p` (voir `REPRISE.md`) |

Les deux respectent `cinematique/scene.ts`. Pendant la scène, le jeu attend (`Partie.jouerLaScene`).

## La méthode, dans l'ordre

1. **Comprendre la scène voulue** : qui, où, ce qui se passe, comment elle finit (elle amène souvent un combat). Le dialogue est écrit par Claude et annoncé comme tel, pour que Théo le corrige. L'encre est le pouvoir du premier perso, pas le thème du jeu.
2. **Repérer le lieu** dans le jeu et le photographier (sous la pluie, de nuit), avant d'écrire les plans.
3. **Faire la liste des animations existantes**, puis créer celles qui manquent (fiche `inkbox-animation`). La deuxième scène en a demandé 13 nouvelles. Ne pas tordre une animation de jeu pour lui faire dire autre chose.
4. **Écrire la partition en données** : places, animations, répliques, effets, plans, au même temps. Tout se lit dans le temps de la scène (`placer(t)`), sans état caché : on peut sauter à n'importe quel instant.
5. **Les effets et pouvoirs sont ceux du jeu** (`affichage/cinema.ts` de chaque perso, `affichage/scene-effets.ts`). Rien n'est inventé pour la scène, sauf s'il doit resservir en combat.
6. **Brancher dans le jeu**, avec le moyen de la lancer.
7. **Contrôler image par image** (`sauter(t)`) : cadrages, lumière des visages, coups, contacts. Puis mesurer ce qui se mesure (pieds, sommets sous le sol, objets traversés).
8. **Tests** (`tests/cinematique.test.ts`, `tests/duel.test.ts`), version d'essai, puis **vidéo sur le PC de Théo** (fiche `inkbox-tournage`) : c'est là qu'on voit les blocages, les couleurs et le son.
9. Mettre en ligne seulement sur son accord.

## Jouer la scène (les règles de Théo)

- **Mouvements naturels.** On change de cap en marchant, jamais en pivotant sur place. Un demi-tour le bras tendu a été jugé « pas naturel ». Aucun geste ne reste tendu pendant un déplacement.
- **Les pieds tiennent au sol** : la marche avance avec le chemin parcouru, à la vitesse de l'animation, et `appuis.ts` retient le reste.
- **Les mains ont une place.** Le premier perso les garde dans les poches de son jean (pas devant le ventre) ; un geste ne sort que la main qu'il prend.
- **Ils se regardent** et se font face. Une arrivée est placée bien en face, pas de travers.
- **Une glissade glisse vraiment au sol**, semelles posées.
- **Les visages se voient** : pas de main ni de perso devant pendant une réplique, pas de visage noir la nuit, pas de fumée sur une tête, personne qui sort du cadre par le haut.
- **Rien ne se traverse** : corps, murs, voitures, pics, tentacules.
- **Le décor est crédible** : un mur posé là pour être cassé se voit. Il en a fait une vraie cage d'escalier avec porte et numéro d'étage.

## Pièges déjà rencontrés

- **Saut de posture** : mesurer une assise avec `acteur.jouer(...)` coupait le fondu en cours. Mesurer toutes les poses avant, pendant un noir.
- **Blocage au lancement** (0,5 s) : tout construire d'avance, un morceau par image (`Duel.monter`), puis compiler les nuanceurs sans arrêter l'image (`Rendu.preparer`).
- **Encre au sol grise** sur une vraie carte graphique, noire en rendu logiciel : la lumière de nuit et le sol mouillé changent les couleurs. Vérifier sur son PC.
- **Son qui sature** sur les gros chocs : les crêtes au-dessus de 0,9 sont arrondies (`src/son/atelier.ts`).
- **Mesurer les pieds** par les sommets de la peau (les semelles), pas par les os : dans certaines poses les os restent à 24 cm du sol même posés.
