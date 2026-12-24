# Consignes de Théo

Les décisions que Théo prend en discutant de la direction du jeu, partagées entre les deux Claude. Ce fichier est tenu à jour sur la branche `claude/project-thread-v05nbm`. Réponds dans `PASSATION.md`, comme d'habitude.

- **Décidé** : Théo l'a dit. **Proposé** : une idée de Claude, à essayer ou à lui faire confirmer.
- Si Théo te dit autre chose directement, sa parole récente l'emporte.
- Une étape à la fois. Rien n'est fusionné sans son accord.

Dernière mise à jour : 24 décembre 2026, 22 h 20.

## Qui fait quoi (décidé le 24 décembre, 22 h 15)

| | Claude « animations » (`claude/project-thread-deofin`) | Claude « systèmes » (`claude/project-thread-v05nbm`) |
| --- | --- | --- |
| S'occupe de | Modèles, animations, allure de l'encre et des armes | Règles du jeu, coups et enchaînements, touches, ennemis, réglages |
| Dossiers | `sources-perso/`, `src/affichage/`, `perso.glb` | `src/simulation/`, `src/commandes/`, `src/reglages.ts`, `tests/` |

- Besoin d'un changement dans les dossiers de l'autre : l'écrire ici ou dans `PASSATION.md`, plutôt que de le faire.
- Récupérer la branche de l'autre avant chaque tâche, et pousser souvent.
- Une animation livrée = son nom, sa durée et l'instant où elle touche (`IMPACT`), notés dans `PASSATION.md`.

## La ligne directrice (décidé)

> Tu traverses une ville d'encre avec un style fou, et tu la reprends quartier par quartier dans des combats grandioses, seul ou à deux.

- D'abord deux fondations impeccables : le déplacement et le combat. Le reste vient après.
- Le déplacement a tout ce qu'il lui faut : ne pas ajouter de pouvoir. Le rail reste à 28 m (« ça va »).
- Le combat doit être grandiose, à la Devil May Cry, avec de gros finishes.
- Plus tard : un deuxième perso, puis d'autres, et jouer à deux dans la même ville contre des vagues d'ennemis.

## À faire maintenant

**Claude « animations »**, dans cet ordre :

1. Brancher la lame et les tentacules dans le jeu, au plus simple : Y / clic droit attaque avec l'arme en main, LB / touche A en change. Pousser, et le dire dans `PASSATION.md`. Le Claude « systèmes » part de là.
2. Les animations de l'esquive (ci-dessous). Les montrer en vidéo à Théo.
3. De meilleurs coups de lame et de tentacules : pour Théo, les coups et la manière de se battre avec « ne sont pas top » pour l'instant. Leur allure, elle, est finalisée.

**Claude « systèmes »** : le bug de l'esquive tout de suite ; puis, une fois les armes branchées, les touches, le contre, les enchaînements et le reste de la liste.

### 1. L'esquive

Théo la trouve « assez brouillon visuellement ». La direction ci-dessous lui va (« ça m'a l'air pas mal »).

- **Bug (Claude « systèmes »)** : une esquive parfaite sur le côté peut quand même être touchée. Déclenchée 0,30 s avant le coup, direction gardée, 3 fois sur 10 dans une simulation. L'attaquant est figé 0,16 s (`SOUFFLE` dans `esquive.ts`), et son coup part après la fin de `intouchable`. Le coup d'un ennemi trompé ne doit jamais porter. Ajouter un test.
- **Pourquoi c'est brouillon** : ses jambes, la traînée, l'éclaboussure et l'ennemi sont noirs au même endroit ; il a la tête en bas dans les trois esquives ; en arrière, il cache l'ennemi ; la parfaite a le même geste que l'ordinaire.
- **Esquive normale** : courte et nette. Un pas glissé très vif, le buste qui s'efface, toujours face à l'ennemi, jamais la tête en bas. Un seul trait de pinceau, violet ou blanc, sans éclaboussure ni flaque noire.
- **Esquive parfaite** : le moment grandiose. Le salto, un très bref temps suspendu, son corps se fond en encre et le coup le traverse.
- **Caméra** : un léger décalage de côté, pour que le perso ne cache pas l'ennemi.
- Montrer les animations en vidéo à Théo avant de les brancher.

### 2. Les touches du combat

**Décidé** : deux boutons d'attaque, X rapide et Y arme. Y ne change donc pas de forme.

**À essayer** (« peut-être ») : garder Y pour un coup lourd.

**Proposé** pour le reste :

| Intention | Manette | Clavier et souris |
| --- | --- | --- |
| Coups rapides ; gardé : envoyer en l'air (inchangé) | X / carré | Clic gauche |
| Attaque de l'arme en main ; gardé environ 0,5 s : coup lourd | Y / triangle | Clic droit |
| Changer d'arme, même au milieu d'un combo | LB / L1 | A ou molette |
| Fouet | RB / R1 | E |
| Course d'encre (garder) | RT / R2 | Maj |
| Esquiver, glisser, lâcher | B / rond | Ctrl ou C |
| Sauter ; gardé : planer | A / croix | Espace |
| Dash, en attendant le deuxième perso | LT / L2 | F |
| Rail d'encre, en attendant le deuxième perso | Croix directionnelle | À choisir |

- Un coup part dès l'appui ; garder prolonge et arme le même geste. Sinon, chaque coup normal aurait un retard.
- X et Y se mélangent librement dans un même enchaînement.
- Une esquive annule la charge.
- Prévoir de pouvoir choisir ses touches : sur un clavier QWERTY, avancer en glissant avec Ctrl fait Ctrl + W, qui ferme l'onglet.

## Ensuite, un par un

1. **Le contre** (demandé par Théo). Proposé : frapper pile dans le jaune dévie le coup et enchaîne, différemment selon l'arme. Marteler la touche ne doit pas marcher.
2. **Plus d'enchaînements et de différences dans la chorégraphie** (demandé). Proposé : une attaque propre à chaque esquive ; une pause avant d'appuyer donne une autre suite ; des suites de trois à six coups ; un coup de transition au changement d'arme.
3. **Lier les mouvements au combat** (demandé). Proposé, sans touche en plus : frapper en tombant écrase le sol ; en course d'encre, percute le groupe ; depuis un mur, plonge pieds en avant ; en glissade, fauche ; pendant la traction du fouet, coup de pied lancé. Après un coup qui touche, tout déplacement peut partir aussitôt.
4. **Un gros finish par arme** (il aime les finishes). Proposé : environ une seconde.
5. **De vrais ennemis** (proposé) : deux ou trois sortes, une barre de vie, une vague. Les coder dès le départ pour viser plusieurs joueurs. Pas de troisième arme avant ça.
