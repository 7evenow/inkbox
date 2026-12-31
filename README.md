# Inkbox

Un bac à sable de parkour en solo, dans le navigateur. On court, on glisse et on se bat dans une ville dessinée à l'encre, qui se colorie là où l'on passe.

On choisit son perso à l'accueil. **Chacun a ses propres pouvoirs, ses animations, ses sons, son HUD, ses touches et ses réglages** ; ils ne partagent que la course, les sauts et les prises. Le premier, en hoodie violet, a l'encre, ses armes et tout le combat décrit plus bas. Le nouveau n'a pour l'instant que la base.

Aujourd'hui : **le combat**, troisième étape : une quinzaine de coups, choisis selon la situation, des bras qui deviennent lame ou tentacules, et trois mannequins d'encre qui se couvrent et ripostent. Une salle d'essai sur un toit, avec une boucle d'obstacles à traverser d'une traite, trois toits voisins au-dessus du vide, et un panneau qui change les réglages pendant qu'on joue.

## Jouer sur son ordinateur

Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```sh
npm install
npm run dev
```

Puis ouvrir l'adresse affichée, en général http://localhost:5173.

Tous les persos :

| Commande | Clavier et souris | Téléphone | Manette |
| --- | --- | --- | --- |
| Courir | ZQSD ou flèches | Pouce gauche | Manche gauche |
| Regarder | Souris | Pouce droit | Manche droit |
| Sauter, plus haut si on garde ; se lancer d'un mur, d'une barre ou d'un poteau | Espace | Bouton Saut | A |
| Second saut | Espace en l'air | Bouton Saut en l'air | A en l'air |
| Super saut | Garder Espace à l'arrêt, puis lâcher | Garder Saut à l'arrêt, puis lâcher | Garder A à l'arrêt, puis lâcher |
| Glisser en courant, lâcher une prise | Ctrl ou C | Bouton Glisse | B |
| Réglages | Tab ou Échap | Bouton Réglages | Start |
| Revenir au départ | R | | Select |
| Changer de perso | P, ou à l'accueil | | |
| Couper le son | M | | |

Le premier perso, en plus :

| Commande | Clavier et souris | Téléphone | Manette |
| --- | --- | --- | --- |
| Coups rapides ; gardé : envoyer en l'air | Clic gauche ou J | Bouton Frappe | X |
| Attaque de l'arme ; gardé : coup lourd, qui part quand on lâche | Clic droit ou L | Bouton Arme | Y |
| Esquiver, près d'un adversaire en colère | Ctrl ou C | Bouton Glisse | B |
| Se protéger, tant qu'on garde ; juste avant un coup : contrer | X ou clic molette | Bouton Contre | LB |
| Finisher, quand la barre est pleine | G | | Y et B ensemble |
| Ouvrir son territoire ; dedans, faire sortir l'arme, ou plonger | X gardé + clic gauche ; clic droit, ou Ctrl | Bouton Contre gardé + Frappe ; Arme, ou Glisse | LB + X ; LB + Y, ou LB + B |
| Changer d'arme : lame ou tentacules | A ou molette | Bouton Change | Croix, haut |
| Dash, vers là où on regarde | F ou K | Bouton Dash | LT |
| Fouet, vers le bord marqué ; Espace en arrivant propulse | E | Bouton Fouet | RB |
| Course d'encre, tant qu'on la garde | Maj | Bouton Encre | RT |
| Rail d'encre, tant qu'on le garde ; Espace pour en sauter | V | Bouton Rail | Croix, bas ou droite |
| Planer, tant qu'on le garde en l'air | Espace | Bouton Saut | A |
| Capuche | H | | Croix, gauche |

À pied, avec tous les persos :

| Mouvement | Quand | Ce que ça donne |
| --- | --- | --- |
| Glissade | Ctrl en courant, ou gardé en retombant | 12 % plus vite, il passe sous les obstacles et accélère dans les descentes |
| Roulade | Toute seule, tombé de 2,4 m ou après 1,2 s en l'air | La chute rend 10 % de vitesse |
| Jambes brisées, le premier perso seulement | Toutes seules, tombé de 9 m ou plus | Elles éclatent en encre, puis se refont en 0,9 s. Pendant ce temps, il avance à 4 m/s et un saut attend la fin. Un second saut ou un dash avant le sol l'évite, la course d'encre aussi ; un pouvoir l'en sort tout de suite |
| Second saut | Espace en l'air, une fois par vol | Un salto vers la direction demandée. Le sol et chaque prise le rendent |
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

Le combat du premier perso. Les mannequins sont à gauche du départ :

| Coup | Quand | Ce que ça donne |
| --- | --- | --- |
| Trois ou quatre coups au sol, puis une fin | Un appui par coup | Il se jette sur l'adversaire le plus proche, à 8 m au plus, ou sur celui vers lequel on pousse. Six enchaînements, chacun son tour : des poings, puis un genou, un coup de pied à la tête, un talon qui s'abat, une roue, ou une rafale de six coups. L'appui suivant le finit |
| Genou sauté, coude | Le même appui | Le jeu les choisit : l'adversaire est loin, ou dans son dos |
| La fin | Le dernier appui | Un salto coup de pied marteau, un coup de pied retourné, un poing énorme qui l'envoie rouler, ou un appui des deux pieds sur lui. Un mur derrière lui : il l'y pousse. Plusieurs autour : il les fauche, ou tourne sur les mains et les envoie tous en l'air. Un autre plus loin : il attrape le premier au fouet et le lui jette dessus |
| L'envoyer en l'air | Touche gardée, au sol | D'un uppercut, ou d'un salto arrière le pied sous le menton, chacun son tour. Il monte avec lui. S'il se couvrait, sa garde s'ouvre, et le coup suivant le finit |
| Trois ou quatre coups en l'air | Un appui par coup, là-haut | Une fois des poings : droit devant, en tournant, la jambe au ciel, puis les deux poings qui l'écrasent au sol. Une fois des pieds : couché derrière son talon, en hélice, puis le talon qui l'écrase. La caméra se met de côté pour les montrer tous les deux |
| Écraser le sol | Un coup en tombant, à plus de 2,4 m du sol | Il fond sur le plus proche en dessous, et tous ceux d'autour volent. Avec l'arme, un autre geste. De plus de 7 m, ils ne se relèvent pas |
| Depuis un mur | Coup rapide, en courant dessus ou accroché | Il se détend et arrive le pied en avant, à 14 m au plus |
| En glissade | Coup rapide | Il fauche ceux de devant, qui décollent à portée de ses poings |
| En course d'encre | Coup rapide | Il percute le groupe et ses bras s'ouvrent : ils volent de chaque côté |
| Fouet, un appui | E vers lui, à 16 m au plus | L'encre l'arrache du sol et il lui tombe dessus : les deux pieds joints, puis le poing armé, chacun son tour. Sa lame dehors, il taille en arrivant. Pressé en plein coup, il part dès que ce coup a porté |
| Fouet, touche gardée | E | Il l'attire devant lui. En combat, les adversaires passent toujours avant le décor : pour s'échapper vers un bord, regarder bien au-dessus d'eux |
| Esquive | Ctrl près d'un adversaire en colère | Un pas glissé en arrière, sur le côté, ou dans son dos, selon où l'on pousse. Rien ne le touche |
| Esquive parfaite | Juste avant le coup, quand les traits autour de sa tête sont jaunes | Il se suspend en plein salto, en encre, et le coup le traverse. L'adversaire reste sonné, et le coup suivant le finit |
| Garde | X, clic molette, bouton Contre ou LB, gardé | Il se couvre de ses bras, de sa lame ou de ses tentacules : les coups s'arrêtent dessus, il recule à peine et son enchaînement continue. Frapper, esquiver ou sauter en sort aussitôt |
| Contre | La même touche, pressée quand ces traits sont jaunes. Marteler la touche ne marche pas | Même en plein enchaînement sur un autre, il dévie le coup de celui qui attaque et le met sur le dos d'une riposte, avec ce qu'il a en main. Il reste sonné, puis se relève : un contre ne tue jamais. Trois pour les poings, trois pour la lame, trois pour les tentacules : l'une quand l'autre était dans son dos, une autre quand ils sont plusieurs autour, et jamais deux fois la même de suite. Trop tôt, il est seulement en garde |
| Son territoire | La garde et une touche de frappe ensemble, les pieds au sol, contre deux gouttes d'encre | Il plaque ses mains au sol : un éclair, un rouleau d'encre qui se dresse tout autour, et une flaque de 9 m pour douze secondes. Elle suit les pentes, s'arrête aux murs et aux bords. Les ennemis y ont les pieds collés : ils ne se jettent plus sur lui, et un coup qui les envoie en l'air les laisse retomber sur place. Lui y court plus vite, et ses pouvoirs y sont gratuits. Un cercle marque chacun de ceux qu'il peut y prendre, un double cercle clair celui qu'il vise. L'arme : la lame sort sous lui et le lance en l'air avec ses voisins ; les tentacules le tiennent à portée de poing, puis le jettent par terre. L'esquive : il s'enfonce dans l'encre, rien ne le touche, et il surgit dans le dos de celui qu'il vise, le poing au ciel. S'il pousse ailleurs, il ressort là. Tant qu'il est chez lui, il est transformé : ses cheveux blancs poussent en crinière et trempent dans l'encre par la pointe, comme un pinceau ; son visage est d'encre, avec de grands yeux blancs ; le squelette de son pantalon se dessine sur tout son corps, et ses mains sont des griffes. Hors de la flaque, ces touches gardent leur rôle ordinaire |
| Finisher | G, ou Y et B ensemble, quand la barre en haut à gauche est pleine | Une petite cinématique que rien n'interrompt, réglée à deux : la caméra se place pour chaque temps fort. Au dernier coup, il repart aussitôt : rien n'arrête le combat. Trois scènes par arme, chacune son tour, et il finit avec ce dont il s'est servi en dernier. Aux poings : il l'emporte au ciel, le martèle et retombe sur lui à pieds joints ; une rafale jusqu'au ciel ; ou il lui laboure le sol avec la tête, le lance, et l'envoie d'un poing d'encre plus gros que lui. À la lame : il le traverse de tous les côtés ; une lame géante arrachée du sol jusqu'au ciel ; ou un seul trait, le temps figé. Aux tentacules : battu contre le sol comme un fléau ; déchiré en deux ; ou broyé dans une main géante. Quand il court, il bouscule ceux qui sont sur son chemin ; s'il n'a pas la place, le jeu prend une autre scène. La barre se remplit en frappant, plus vite avec les esquives parfaites et les coups de grâce ; contrer sans attaquer la remplit bien plus lentement |

Un saut ou un dash coupe un coup qui a touché. Toucher quelqu'un rend le second saut. Une fois frappés, les mannequins se couvrent parfois les bras devant eux : les coups simples ne leur font plus rien, et au bout de trois ils ripostent. Ils attaquent un à la fois ; des traits autour de la tête du perso préviennent, plus longs du côté du danger.

Ses armes. Elles ne coûtent rien : l'arme choisie jaillit quand il frappe avec, et rentre quand il frappe des poings, ou 6 s après s'en être servi. En changer en plein coup attend la fin de ce coup. Les deux touches comptent dans le même enchaînement : trois ou quatre coups rapides, puis l'arme, et c'est elle qui finit.

| Arme | Les trois premiers appuis | La fin | En l'air | Touche gardée |
| --- | --- | --- | --- | --- |
| Lame | Quatre enchaînements, chacun son tour. Il fauche ou il plante, revient ou arrache la lame du sol, puis tourne en l'air avec elle ou hachure l'autre de cinq coupures. Il touche tous ceux qui sont devant lui. De loin, il commence par une ruée, la pointe en avant | Une fois il l'abat sur l'adversaire, une fois il le traverse d'un trait : l'autre ne s'ouvre qu'un instant après, dans son dos. Un autre tout près : deux tours au ras du sol, qui les envoient tous au loin | Une taille qui monte, une vrille couchée ou une grande roue, puis un plongeon à deux mains | Trois coups lourds, chacun son tour. Un saut périlleux avant, et il l'abat : le sol s'ouvre en deux devant lui. Un trait presque au sol, et l'encre continue seule, en croissant, jusqu'à 15 m. Ou la lame plantée, puis arrachée : des lames sortent du sol l'une après l'autre et soulèvent toute la rangée |
| Tentacules | Un coup de fouet d'un bras, un de l'autre, puis chacun son tour : les deux bras qui s'abattent, une rafale de piques, ou des ciseaux. De loin, la pique part d'abord : 7 m, sans avancer | Chaque fois une autre fin, aussi vive que le reste : des pieux sortent du sol sous l'adversaire et l'envoient en l'air, à toi de le suivre ; ou il le harponne, l'arrache du sol et l'accueille d'une ruade ; ou ses tentacules le soulèvent comme des échasses et il lui retombe dessus. Un autre tout près : une couronne de pieux autour de lui, ou les deux bras ouverts qui tournent | Un fouet, des ciseaux, puis les deux bras tressés en massue | Quatre coups lourds, chacun son tour. Ses bras portent une main plus grande que lui, et il l'abat : elle écrase tous ceux qui sont dessous. Ils se plantent loin devant et il recule : l'élastique le lance les pieds en avant, jusqu'à 14 m. Il attrape quelqu'un, même couvert, et le bat contre le sol à droite puis à gauche tant qu'on garde la touche. Entouré, il se tord comme un ressort et devient un cyclone, qui les soulève tous et les jette au loin |

Chaque coup part d'où finit celui d'avant. Celui qui l'encaisse réagit selon l'endroit touché : la tête qui part, le ventre plié, un tour sur lui-même, les genoux qui lâchent, ou des mètres de glissade sur les talons.

Le coup lourd : le premier coup part dès l'appui, le lourd vient ensuite si la touche reste gardée. Tant qu'il le retient, il se ramasse, l'encre du sol monte vers son arme et elle grandit ; il peut encore changer de cible. Lâché tôt, il repousse et ouvre une garde. Chargé à fond (0,55 s, une note et un éclat le disent), aucune garde ne l'arrête et il emporte tout le monde. À la lame, si l'adversaire est loin, c'est le croissant ou le geyser qui part : ils vont le chercher, lui ne bouge pas. Un mur les arrête. Une esquive annule la charge, un coup reçu aussi, sauf quand les tentacules tiennent quelqu'un.

Dès que ses mains servent à grimper, à se balancer ou à un autre pouvoir, l'arme rentre dans sa manche, puis ressort.

Ses pouvoirs. Le dash et le rail coûtent de l'encre :

| Pouvoir | Prix | Ce que ça donne |
| --- | --- | --- |
| Dash | Une goutte | 5 m tout droit, au sol, en l'air ou depuis un mur. Il monte ou plonge si le joueur regarde vers le haut ou vers le bas. Il traverse ce qui fait moins de 3,6 m d'épaisseur, arrête une chute, attrape les barres et les poteaux au passage |
| Fouet | Gratuit | Il part de sa main et s'enroule sur le bord que regarde le joueur, à 32 m au plus. Un coup de bras, le fouet se décroche, et il s'envole vers le bord sur son élan : en route, il peut sauter, dasher ou aller ailleurs. Au sol, E gardé tend encore : il part plus fort et va plus loin. Espace au moment où il arrive le propulse droit devant, ou vers là où il pousse, en un grand arc : 30 m/s au départ, 5 m de haut, une trentaine de mètres ; sinon il arrive debout et continue de courir. Son fouet se reforme ensuite en 0,5 s : la marque sur le bord est vide, et se remplit. Sur un adversaire, il n'attend jamais |
| Course d'encre | Gratuit | Tant que Maj est gardé, il fond en une masse d'encre liquide qui rebondit sur le sol, et file à 21 m/s. Dès qu'il vole ou s'accroche, il retrouve son corps, transformé, avec de l'encre qui tourne autour de lui. En fonçant dans un mur, ou en le longeant, il court dessus : le long, en biais ou droit vers le haut, sans fin. En haut, il s'envole sur son élan et reste en encre jusqu'à ce que Maj soit lâché. Espace le fait sauter du mur, Ctrl le fait lâcher |
| Rail d'encre | Une goutte | Tant que la touche est gardée, l'encre part de sa main tendue et dessine un rail là où regarde le joueur ; il glisse dessus : 28 m au plus, à 16 m/s. Il ralentit en montant et accélère en descendant ; une chute devient de la vitesse. Le rail passe par-dessus les obstacles bas et longe les murs. Au bout, ou dès que la touche est lâchée, il garde son élan. Espace le fait sauter du rail, et son second saut lui est rendu |
| Planer | Gratuit, 1,6 s | Espace gardé en l'air : des jets d'encre partent de ses mains, freinent sa chute et le portent à 10 m/s. Repris en l'air, un appui gardé (plus de 0,14 s) fait planer sans dépenser le second saut ; un appui bref fait le second saut. Le temps de vol revient toujours avec le second saut : au sol, à chaque prise, avec le fouet et le rail |

La réserve tient deux gouttes. Au sol, il en revient une par seconde. En l'air, seuls les prises et les obstacles en rendent, une chacun. Entre les toits, derrière le départ à gauche, il y a donc toujours une prise au milieu du vide pour aller plus loin.

La salle d'essai a quatre terrains à part autour de la terrasse : les toits à gauche, le fouet à droite, l'avenue derrière, et le quartier des combats derrière la fresque, dont l'entrée est au fond à gauche. Il a sept groupes, de un à huit adversaires, dans les rues et sur les toits : le nombre est peint au sol devant chacun. Un groupe battu le reste tant qu'on est là, et se reforme quand on s'éloigne à plus de 26 m.

Au fond à droite de la terrasse, **les objets** : sept exemples de vraie physique, avec [Rapier](https://rapier.rs). Des caisses et un muret à renverser, une vitrine et des colonnes qui volent en éclats, un pantin mou, une boule de démolition, et une voiture à pousser dans des bidons. On bouscule les petits objets en courant, et chaque coup, onde ou explosion les envoie. En s'éloignant, ou avec R, tout se remet en place.

## Changer les réglages

Les valeurs que tous les persos partagent sont dans [`src/reglages.ts`](src/reglages.ts), et celles d'un perso dans son dossier ([`src/persos/premier/reglages.ts`](src/persos/premier/reglages.ts)), avec leur nom, leurs limites et une ligne d'aide. Le panneau se construit tout seul à partir de ces fichiers : ajouter une ligne ajoute un curseur. Les réglages d'un perso ont leurs propres onglets, et ne se montrent que quand il est joué.

Dans l'onglet **Ambiance**, deux choix : l'**heure** (comme le jeu, matin, midi, fin de journée, soir) et la **météo** (pluie ou temps sec). Sous eux, **chaque effet du rendu** a son interrupteur et ses curseurs (ombres, lumière, couleurs, matières, flou, brouillard, particules, vent), à régler en jouant : « Copier » en fait un texte à coller dans la discussion. Leurs valeurs de départ sont dans [`src/affichage/heros/effets.ts`](src/affichage/heros/effets.ts).

En jouant, une valeur changée agit tout de suite et reste enregistrée dans le navigateur. « Copier » donne la liste des valeurs changées, pour les reporter dans le fichier.

## Comment c'est rangé

```text
src/
  persos/         un dossier par perso, avec tout ce qui n'est qu'à lui : lire persos/LISEZMOI.md
    tous.ts       la liste des persos
    contrat.ts    ce que dit la fiche d'un perso
    premier/      son modèle, ses pouvoirs, son combat, ses effets, ses sons, son HUD, ses touches, ses réglages
    deuxieme/     son modèle, ses étoffes et ses mèches
  incarnation.ts  le perso en jeu, monté d'après sa fiche
  cinematique/    les scènes jouées par le jeu : lire cinematique/LISEZMOI.md
  partie.ts       relie les commandes, le jeu et l'image
  principal.ts    la page, et le choix du perso
  reglages.ts     les valeurs que tous partagent, nommées
  commandes/      clavier, souris, doigts, manette, et les touches de tous
  simulation/     le jeu lui-même : corps, collisions, un fichier par mouvement commun, les adversaires
  affichage/      caméra, décor, encre, poussière, mannequins, les gestes que tous partagent (mouvements.glb)
  son/            les bruitages que tous partagent, calculés sans aucun fichier
  interface/      accueil, panneau de réglages, choix du perso, mesures
  ville/          les lieux, décrits par une liste d'éléments
tests/            des robots qui jouent sans écran, et la vraie page avec chaque perso
outils/           préparation des modèles, une visionneuse pour les regarder, et un studio pour corriger les animations
sources-perso/    de quoi refaire les modèles et leurs animations
```

Quatre règles tiennent l'ensemble :

- **Un perso, un dossier.** La base ne va jamais rien chercher chez un perso, et un perso jamais chez un autre. Le mode d'emploi : [`src/persos/LISEZMOI.md`](src/persos/LISEZMOI.md).
- **La simulation ne connaît ni l'écran ni le son.** Elle avance de 120 pas par seconde sur tous les ordinateurs. L'affichage la lit, sans jamais la modifier.
- **Un mouvement, un fichier.** Il dit quand il commence, ce qu'il fait et quand il finit. [`table.ts`](src/simulation/mouvements/table.ts) décide qui passe avant qui, et chaque perso y glisse les siens.
- **La ville est une liste.** Les collisions et le dessin lisent la même.

## Vérifier et construire

```sh
npm run verifier   # types, tests et construction
npm run build      # le jeu prêt à publier, dans dist/
```

Pour changer un modèle :

```sh
npm run alleger-perso -- chemin/vers/son-modele.glb src/persos/deuxieme/deuxieme.glb   # n'importe quel perso, sauf le premier
npm run decouper-premier   # le premier : son fichier porte aussi les mouvements communs et les mannequins
npx vite build -c outils/visionneuse/vite.config.ts   # les regarder tous en 3D
npx vite build -c outils/studio/vite.config.ts        # rejouer et retoucher les animations : outils/studio/LISEZMOI.md
```

## Les étapes

Chaque étape arrive dans une pull request avec une version jouable, et rejoint la branche principale une fois validée.

1. **Le socle** : le projet, le perso, une salle d'essai et un panneau de réglages.
2. **À pied** : course, virages, sauts, glissade, roulade, caméra.
3. **Le parkour** : franchir, se hisser, courir sur les murs, barres et poteaux.
4. **Les pouvoirs**, un par un : le dash, le fouet, la course d'encre, le rail d'encre et le vol plané.
5. **Le combat** : trois mannequins d'encre, l'esquive, la lame et les tentacules, puis de vrais adversaires.
6. **Le skate** : rouler, grinder, figures de planche.
7. **La ville** : un premier quartier dessiné à la main, puis d'autres.
8. **L'habillage** : coloriage, jour et nuit, musique, menus.
9. **Les extras** : construction, tenue, photo et le reste.
