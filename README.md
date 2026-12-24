# Inkbox

Un bac à sable de parkour en solo, dans le navigateur. Un perso en hoodie violet court, glisse et vole dans une ville dessinée à l'encre, qui se colorie là où il passe.

Aujourd'hui : **le parkour**. Une salle d'essai sur un toit, avec une boucle d'obstacles à traverser d'une traite, et un panneau qui change les réglages pendant qu'on joue.

## Jouer sur son ordinateur

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```sh
npm install
npm run dev
```

Puis ouvrir l'adresse affichée, en général http://localhost:5173.

| Commande | Clavier et souris | Téléphone | Manette |
| --- | --- | --- | --- |
| Courir | ZQSD ou flèches | Pouce gauche | Manche gauche |
| Regarder | Souris | Pouce droit | Manche droit |
| Sauter, plus haut si on garde ; se lancer d'un mur, d'une barre ou d'un poteau | Espace | Bouton Saut | A |
| Super saut | Garder Espace à l'arrêt, puis lâcher | Garder Saut à l'arrêt, puis lâcher | Garder A à l'arrêt, puis lâcher |
| Glisser en courant, lâcher une prise | Maj ou C | Bouton Glisse | B |
| Réglages | Tab ou Échap | Bouton Réglages | Start |
| Revenir au départ | R | | Croix, bas |
| Capuche | H | | |
| Couper le son | M | | |

À pied :

| Mouvement | Quand | Ce que ça donne |
| --- | --- | --- |
| Glissade | Maj en courant, ou gardé en retombant | 12 % plus vite, il passe sous les obstacles et accélère dans les descentes |
| Roulade | Toute seule, tombé de 2,4 m ou après 1,2 s en l'air | La chute rend 10 % de vitesse |
| Super saut | Espace gardé à l'arrêt, puis lâché | Environ 5 m de haut, vers la direction demandée |
| Bonds enchaînés | Espace dès la réception | 5,5 % de plus à chaque bond, jusqu'à 14,5 m/s |
| Demi-tour | Repartir dans l'autre sens en pleine course | Il freine, puis repart |

Le parkour part tout seul, en courant ou en sautant vers ce qu'on veut attraper :

| Mouvement | Quand | Ce que ça donne |
| --- | --- | --- |
| Franchir | Un obstacle de 1,6 m au plus, pas trop épais | Une main posée, il passe sans ralentir |
| Monter | Un obstacle de 1,6 m au plus, trop épais pour passer par-dessus | Il bondit dessus |
| Plongeon | Espace juste avant un obstacle | Les deux mains devant, jusqu'à 4,2 m d'épaisseur |
| Se hisser | Un rebord à portée de mains | Il monte dessus. Sans direction demandée, il reste suspendu |
| Course murale | Sauter en longeant un mur | Près de 2 s sur le mur |
| Grimper | Courir droit dans un mur | 3 m de plus, puis il se hisse, ou redescend en freinant |
| Appui mural | Espace contre un mur | Il repart de l'autre côté |
| Barre | Sauter vers elle | Il se balance ; Espace le lance en haut de l'élan |
| Poteau | Sauter à côté | Il tourne autour ; Espace le lance dans la direction demandée |
| Gouttière | Courir ou sauter vers elle | Il y grimpe |

## Changer les réglages

Toutes les valeurs du jeu sont dans [`src/reglages.ts`](src/reglages.ts), avec leur nom, leurs limites et une ligne d'aide. Le panneau se construit tout seul à partir de ce fichier : ajouter une ligne ajoute un curseur.

En jouant, une valeur changée agit tout de suite et reste enregistrée dans le navigateur. « Copier » donne la liste des valeurs changées, pour les reporter dans le fichier.

## Comment c'est rangé

```text
src/
  reglages.ts     toutes les valeurs, nommées
  partie.ts       relie les commandes, le jeu et l'image
  commandes/      clavier, souris, doigts, manette
  simulation/     le jeu lui-même : corps, collisions, un fichier par mouvement
  ville/          les lieux, décrits par une liste d'éléments
  affichage/      perso (perso.glb, déjà allégé), animations, caméra, décor, encre, poussière
  son/            les bruitages, calculés sans aucun fichier
  interface/      accueil, panneau de réglages, mesures
tests/            des robots qui jouent sans écran
outils/           préparation du perso
```

Trois règles tiennent l'ensemble :

- **La simulation ne connaît ni l'écran ni le son.** Elle avance de 120 pas par seconde sur tous les ordinateurs. L'affichage la lit, sans jamais la modifier.
- **Un mouvement, un fichier.** Il dit quand il commence, ce qu'il fait et quand il finit. [`table.ts`](src/simulation/mouvements/table.ts) décide qui passe avant qui.
- **La ville est une liste.** Les collisions et le dessin lisent la même.

## Vérifier et construire

```sh
npm run verifier   # types, tests et construction
npm run build      # le jeu prêt à publier, dans dist/
```

Pour changer le perso, exporter un nouveau `.glb` puis lancer `npm run alleger-perso -- chemin/vers/perso.glb`.

## Les étapes

Chaque étape arrive dans une pull request avec une version jouable, et rejoint la branche principale une fois validée.

1. **Le socle** : le projet, le perso, une salle d'essai et un panneau de réglages.
2. **À pied** : course, virages, sauts, glissade, roulade, caméra.
3. **Le parkour** : franchir, se hisser, courir sur les murs, barres et poteaux.
4. **Le style** : saltos, figures et enchaînements.
5. **Les pouvoirs** : dash, mèche, rail d'encre, flaque, ralenti, ailes.
6. **Le skate** : rouler, grinder, figures de planche.
7. **La ville** : un premier quartier dessiné à la main, puis d'autres.
8. **L'habillage** : coloriage, jour et nuit, musique, menus.
9. **Les extras** : construction, tenue, photo et le reste.
