# Consignes de Théo

Les décisions que Théo prend en discutant de la direction du jeu, partagées entre les deux Claude. Ce fichier est tenu à jour sur la branche `claude/project-thread-v05nbm`. Réponds dans `PASSATION.md`, comme d'habitude.

- **Décidé** : Théo l'a dit. **Proposé** : une idée de Claude, à essayer ou à lui faire confirmer.
- Si Théo te dit autre chose directement, sa parole récente l'emporte.
- Une étape à la fois. Rien n'est fusionné sans son accord.

Dernière mise à jour : 26 décembre 2026, 6 h 55.

## Le rendu du jeu : My Hero (décidé le 31 décembre 2026)

- **My Hero est la base, et le seul rendu.** « L'ancien style, il n'existe plus, c'est-à-dire qu'on ne l'utilisera plus. La base, c'est My Hero avec tous les effets. » Cette règle l'emporte sur tout ce que les pages plus bas disent de l'ancien dessin.
- **Le jeu ressemble un pour un à la page des looks**, avec tous ses effets : étalonnage, tone mapping, matières, grain, lumière rebondie, ombres douces, ombres des lampes, fenêtres, occlusion, bloom, profondeur de champ, vent.
- **Jamais de points dans les ombres**, même au loin : loin, une ombre plus simple mais lisse et de la bonne couleur.
- **Le brouillard et les particules sont « situationnels »** : le même dessin, dosé selon le lieu, l'heure, la météo, la scène et le pouvoir.
- **L'heure** se choisit par matin, midi, fin de journée ou soir, sans curseur ; la **météo** se coupe.
- **Le flou ne commence qu'au loin** (Théo, 31 décembre : « le flou, là, il est beaucoup trop proche »). Tout ce avec quoi on joue reste net.
- **Un curseur pour chaque effet**, dans le jeu, pour qu'il les règle lui-même (31 décembre).
- **Tous les rendus tournent sur sa carte graphique** (31 décembre, 2 h 55 : « que tous les rendus doivent tourner sur ma carte graphique ») : images, vidéos, essais en jeu, et plus seulement les vidéos. Son PC, dossier `Documents\jeu` ; méthode dans la fiche `inkbox-tournage`.
- Plus tard : des réglages maximum, moyen et faible pour le joueur.

## Comment les deux Claude travaillent (décidé le 24 décembre, 22 h 17)

**Le principe : un relais.** Théo travaille avec un Claude, puis avec l'autre quand il n'a plus de quota. Chacun peut toucher à tout : ni l'un ni l'autre n'a de domaine réservé.

Tout est sur `main`, fusionné à la demande de Théo le 27 décembre à 1 h 42 (« pushe et merge tout ce qui a etait fait ») : la ville et ses événements, et tout le deuxième perso. La branche commune reste `claude/project-thread-v05nbm` : partir de `main`, y travailler, et attendre son accord avant la fusion suivante.

Pour chaque relais (proposé) :

- **En arrivant** : récupérer la dernière version, puis lire `PASSATION.md` et ce fichier.
- **En travaillant** : pousser après chaque morceau qui marche, car le quota peut finir sans prévenir.
- **En partant** : écrire dans `PASSATION.md` ce qui est fini, ce qui est en cours, et la prochaine chose à faire.
- Un seul Claude code à la fois.
- **Exception, depuis le 26 décembre à 6 h 48** : Théo fait avancer deux choses en même temps. Un Claude fait le petit quartier d'essai à côté de la salle (l'environnement visuel), l'autre les pouvoirs et la façon de jouer du deuxième perso. Pour ne pas se gêner (proposé) :
  - le deuxième perso : seulement `src/persos/deuxieme/`, `tests/deuxieme/` et `sources-perso/deuxieme/`, plus une question dans `pouvoirs.ts` s'il en manque une ;
  - le quartier : la ville, le décor et le rendu ;
  - avant chaque envoi, récupérer la branche et la fusionner, jamais de force. Avant de fusionner sur `main`, vérifier que ce que l'autre a posé sur la branche est prêt, sinon n'envoyer que sa partie.
- Une animation livrée = son nom, sa durée et l'instant où elle touche (`IMPACT`), notés dans `PASSATION.md`.

## La ligne directrice (décidé)

> Tu traverses une ville d'encre avec un style fou, et tu la reprends quartier par quartier dans des combats grandioses, seul ou à deux.

- D'abord deux fondations impeccables : le déplacement et le combat. Le reste vient après.
- Le déplacement a tout ce qu'il lui faut : ne pas ajouter de pouvoir. Le rail reste à 28 m (« ça va »).
- Le combat doit être grandiose, à la Devil May Cry, avec de gros finishes.
- Un deuxième perso est là, d'autres viendront. Plus tard : jouer à deux dans la même ville contre des vagues d'ennemis.
- **Envisagé par Théo pour plus tard** (26 décembre, 6 h 30, pas encore décidé) : « une très grande ville, une histoire, des cinématiques, plusieurs personnages », étalés sur quelques semaines. Le poids le permet : tout le jeu fait 3,5 Mo compressé, dont 1,9 Mo pour le premier perso. Des cinématiques jouées par le jeu, comme les finishers, pas en vidéo. Avec beaucoup de persos, ne plus tous les charger dès l'accueil (dernière ligne de `principal.ts`). Pour que ça reste fluide : le plan plus bas.
- **Pas de version mobile pour l'instant** (25 décembre, 12 h 47) : « on perd du temps à faire la version mobile à chaque fois ». Une fois le jeu terminé, il décidera si elle est utile. Les boutons tactiles restent comme ils sont : ne plus en ajouter, ni les placer, ni les vérifier. On pense manette, clavier et souris.

## La ville qu'il veut (26 décembre, 6 h 43)

- **Une seule très grande ville découpée en quartiers à récupérer**, « un peu comme dans les jeux Spider-Man, Infamous, Prototype ». La même heure partout : pas de moment de la journée propre à chaque quartier (refusé).
- **La ville qui se recolore quand on la reprend : écartée.** Celui qui manipule l'encre ne sera « qu'un perso parmi d'autres », et le nom du jeu changera sans doute. Ne plus bâtir le jeu autour de l'encre. La phrase de la ligne directrice, plus haut, date d'avant.
- **Le style graphique reste** : « top, qui me plaît beaucoup ». Mais la salle d'essai, blanche et orange, n'est pas assez poussée pour une ville : elle serait « visuellement ennuyeuse ».
- Ce qui compte pour lui : une ville belle et dynamique, « beaucoup par sa lumière », ses ambiances, ses bâtiments, et de la vie : des PNJ qui ne sont pas que des méchants, des voitures, des interactions au hasard.
- **Le carrefour, demandé à 6 h 46, devenu le premier quartier** : « un bloc de quelques bâtiments plus ou moins grands », avec de la verticalité, des toits, des escaliers de secours, des néons qui éclairent les rues, de la brume et de la pluie. Il est à côté de la salle d'essai, au bout d'un pont, et la nuit tombe quand on y entre. Il veut « presque un rendu, ce qu'on voit de très beau dans les rendus RTX avec la lumière […] c'est ça qui va faire le sel visuel du jeu ».
  1. Les bâtiments et la lumière : faits, à juger par lui.
  2. Les passants et les voitures. Fait le 26 décembre.
  3. Un premier événement au hasard. Fait le 26 décembre : une agression à arrêter.

## Ses idées pour la suite (26 décembre, 7 h 23, après avoir joué au carrefour)

Il est « assez impressionné » : la ville « très belle », les lumières, les reflets, l'eau. À garder pour plus tard, sauf les passants, en cours :

- **Un jeu de justiciers** : « un groupe de jeunes héros, mais pas vraiment des héros officiels, ils font un peu ce qu'ils veulent, un peu comme My Hero Academia Vigilantes ». Une envie forte, pas encore une décision.
- **Les ruelles entre les grands bâtiments**, « où il se passe des trucs un peu bizarres » : ce qu'il préfère du carrefour. À exploiter.
- **De vrais ennemis** (« ils peuvent pas rester comme ça »), avec une vraie conduite : attaquer à vue, s'en prendre aux passants, et quand presque tout leur groupe est tombé, s'enfuir dans les ruelles.
- **Des PNJ légers et tous différents** (fait le 26 décembre, à juger par lui) : un stock de pièces assemblées au hasard. **Ils doivent coller exactement au style des persos principaux** : il a refusé une première version « en pâte à modeler » (bras mal connectés, visages, yeux et cheveux qui n'ont « rien à voir »). Ils ont leur dossier, comme un perso, avec leurs éléments visuels et toutes leurs réactions et animations, partagées selon la situation : c'est son idée, `src/pnj/`.
- **Des voitures qu'on reconnaît à leur silhouette** (accordé à 7 h 28, fait le 26 décembre, à juger par lui) : d'après des photos des vraies, sans logo ni marque ni vrai nom, les belles plus rares. **Deux lui tiennent à cœur et doivent être parfaites : la Nissan Skyline R34 et la Toyota Supra MK4.** Puis une sportive (911, peut-être une Ferrari), le Kangoo, une citadine façon Twingo, une vieille berline, un van, le taxi.

Mis de côté par lui le 30 décembre, **à lui rappeler le moment venu** :

- **Le retour à la même pose entre les gestes** (9 h 24 et 9 h 25), quand on reprendra les animations avec le nouveau corps, après les vêtements. En combat comme dans les cinématiques, il trouve ce retour « absolument dégueulasse » : « si ça se voit pas dans d'autres jeux, il y a pas de raison que ça se voit chez nous ». Presque chaque coup du deuxième finit sur `finit()` / `FIN` (`sources-perso/deuxieme/bagarre.py`). Piste proposée : faire partir le geste suivant avant que cette pose soit atteinte, et varier les fins. Pour les cinématiques, la cause n'a pas été cherchée.
- **Des décors plus détaillés**, toujours stylisés, sans alourdir le jeu (8 h 07 : « tu me feras penser à revenir sur ça »). À lui en reparler une fois le corps commun validé.

## Garder une grande ville fluide (le plan, 26 décembre, 6 h 40)

> « Pour qu'on garde une fluidité max, même sur une ville qui serait très très grande. »

- **Le carrefour tient 60 images par seconde sur son MacBook Air M1** depuis l'allégement du 26 décembre (25 avant). Il veut qu'on gagne en fluidité **sans perdre en qualité**.
- **La ville se charge et se dessine par morceaux** depuis le 26 décembre après-midi (« va falloir que ça marche très bien »). Dans la ville d'aujourd'hui, l'image et sa vitesse n'ont pas changé : ce travail sert à l'agrandir.

**La taille visée** (26 décembre, 14 h 12) : le carrefour, 76 m de côté, n'est qu'un simple carrefour. Un quartier ferait 400 à 500 m de côté, soit 30 à 40 carrefours, et la ville 8 à 10 quartiers. « Il faudra voir, puis il y en aura sûrement qui seront plus grands que d'autres, mais dans l'idée, ça me déplaît pas. »

**Le premier quartier, pour essayer** (Théo, 26 décembre, 15 h 16) : il voulait d'abord l'attendre (14 h 38), puis a demandé d'en faire un tout de suite, à la place du carrefour. « On veut juste voir ce que donne ce quartier en tant que tel. À jouer dedans, à se déplacer […] Est-ce que c'est intéressant à jouer, et à parcourir ? » La même place, après le pont ; des bâtiments et des hauteurs très différents ; un métro, pour essayer un lieu souterrain. **Aucune interaction de plus** que celles qui existent déjà. À juger par lui.

**Son avis** (26 décembre, 16 h 15) : « purement en termes de bâtiments et tout, je trouve ça très très bien ». La forme de la ville est donc validée. Ce qui manque, dans un second temps :

- **Les toits** : pas assez de choses dessus, pas assez de vie, alors qu'on passe beaucoup de temps en hauteur. « On devrait essayer de le travailler un peu plus. »
- **La vie en général** : des affiches dans les rues, « des trucs comme ça ».
- **Les textures** : les améliorer, « les changer un peu ».

Ce qui en fait une ville et pas de grandes rues qui s'étendent à l'infini : on ne voit jamais le bout d'une rue, elles ont des largeurs différentes, un cœur et des repères se voient de loin, chaque coin a sa vie, rien n'est parfaitement régulier, et les toits, les murs et les ruelles s'enchaînent.

**Ensuite, dans l'ordre** (14 h 38) :

1. Les problèmes de caméra : corrigés le 26 décembre, à juger par lui (voir `PASSATION.md`).
2. Les ennemis : à quoi ils ressemblent (de nouveaux modèles 3D), leur comportement, et tous les événements qu'on peut rencontrer dans la ville.
3. Le deuxième perso, fini a minima.

**En place :**

- `affichage/morceaux.ts` : des carrés de 64 m. Ceux qui sont hors de l'image ne se dessinent pas, mais restent prêts. À moins de 150 m, tous les détails. Plus loin, la silhouette (grosses masses et néons), puis, au-delà de 290 m, seulement les immeubles : jamais de trou. Un morceau se prépare par petits bouts, le plus proche d'abord, et s'oublie à 175 m. S'il réapparaît ailleurs, ce qui est à moins de 110 m se charge tout de suite.
- `affichage/places.ts` : la nuit, 32 lampes allumées au plus, celles qui comptent là où est l'œil. Une ville peut donc en avoir des milliers. Avec 32 ou moins, rien ne change jamais.
- `prises.ts` et `Terrain.rayon` ne regardent plus qu'autour de lui, avec les mêmes résultats qu'avant.
- Les numéros du trait d'encre recommencent après 29 000, l'ombre lointaine suit le perso, et une planche de motifs pleine en ouvre une autre.
- `tests/grande-ville.ts` répète un pâté de maisons du quartier N × N fois. `morceaux.test.ts` et `grande-ville.test.ts` échouent si une image dessine trop, si un trou apparaît en courant, ou si les règles ralentissent avec la taille de la ville.

**Mesuré** dans le premier quartier : au plus 380 000 triangles et 75 objets par image, pour une limite de 420 000 et 170. Avant lui, sur 81 carrefours (740 m de côté, 2 025 lampes), sans carte graphique : une image de nuit prend environ 280 ms, contre 215 ms pour un seul carrefour avec l'ancien code. Préparer la ville en courant à 35 m/s prend 0,3 ms par image en moyenne, 6 ms au pire. Sur sa machine : jamais essayé.

**Reste à faire avant une ville entière :**

- Chaque mannequin de la ville existe dès le départ. Les voitures et les passants, eux, suivent le perso.
- La brume a une seule hauteur pour toute la ville (`brume`).
- La liste des éléments se construit d'un coup au départ, silhouettes comprises.

## Les persos (décidé le 26 décembre, 3 h 20 et 3 h 52)

> « Il faut simplement en fait que un perso soit lié à ses animations, ses sons, son HUD, et que ce soit rien qu'à lui, et que quand c'est ce personnage qui est joué, c'est ses animations, ses pouvoirs, ses machins qu'on vient chercher. En fait, c'est tout simple. »

- **Chaque perso est entièrement séparé des autres** : apparence, animations, pouvoirs, armes, corps à corps, sons, HUD, touches, réglages. Ils ne partagent que la course, les sauts et la façon de s'agripper. Fait, avec un mode d'emploi : `src/persos/LISEZMOI.md`.
- **Tout ce qui existait est au premier.** Dans le doute, une ressource est à lui.
- Il veut un système « logique, simple et répétable », pour que les prochains persos s'ajoutent « sans accroc » : passer par la fiche, ne jamais contourner.
- **Le premier est validé** (« pouvoir, arme, finisher, territoire, tout ça c'est bon ») : ne plus y toucher, et pas la peine de le tester à nouveau.
- **Ses pouvoirs se décident avec Théo depuis le 26 décembre à 6 h 48.** Trois pistes proposées, sa réponse attendue : les cœurs (marquer, se téléporter, faire sauter), le feu, la gravité. Pas d'encre : elle est au premier.
- **Le pouvoir du deuxième est décidé : les explosions** (Théo, 26 décembre, 6 h 50). Ses déplacements sont codés à sa demande (7 h 09) : R1 / E la propulsion, R2 / Maj la charge au sol et sur les murs, et en l'air un vrai vol piloté, croix gardée au sol le super saut (croix en l'air : le second saut, rien d'autre). Rien n'est prêté du premier, et elle n'a pas d'encre. Son avis sur la première version (7 h 37) : une explosion doit claquer, jamais ressembler à du feu ni à de la fumée ; en charge, les deux bras en arrière, portée au-dessus du sol, la poitrine haute, les genoux repliés, et un pied qui se pose sur le mur avant de monter ; R1 doit donner autant envie que le grappin (7 h 56 : même logique que lui, un bord visé, puis sauter au bon moment pour en repartir ; sans bord, une seule explosion en l'air, peut-être deux plus tard avec un arbre de talents) ; le super saut va haut. À 8 h 14, sur ses animations : « ça manque de fluidité », « c'est très rigide ». Elles doivent être souples, stylées, et jamais toujours la même ; R1 part d'un gros impact et l'envoie avec violence, pas en ligne mesurée comme le grappin ; le rebond est un salto, les mains posées sur le bord, et l'explosion la relance de là ; en charge, elle ne reste jamais figée. Refait dans ce sens à 9 h 11. Son avis à 14 h 06 : « c'est pas encore bon ». Ses explosions doivent valoir l'encre à l'image ; en charge, elle vole avec stabilité, les bras en arrière plus écartés, jamais « un métronome » gauche, droite ; la deuxième explosion de R1 ne part jamais juste avant d'arriver, et change un peu sa direction. À 14 h 55 : **aucune figure inutile**. Un salto ou une vrille doit servir le mouvement, jamais s'y ajouter, et toute la suite doit être fluide et cohérente. Donc rien n'est tiré au sort : c'est la poussée qui choisit (`affichage/figures.ts`), et c'est sa route qui la penche (`affichage/assiette.ts`). À 15 h 35, le super saut est « très bien ». R1 ne fait plus de diagonale : elle va droit au bord, et chaque main pousse de son côté pour la diriger ; R2 est « boring », à refaire après son accord, pas avant. À 15 h 42, avec des images de Bakugo : le plus important est son corps, **acrobatique, qui se laisse emporter par l'explosion** (tête en bas, jambes écartées et pliées, buste tordu, un bras qui vise et l'autre qui pousse), et ses explosions sont des **étoiles à quatre branches** et des éclats qui scintillent, jamais des nuages. Ses déplacements sont finis pour Théo (17 h 55). Ne pas toucher à son modèle.
- **Son combat, validé** (Théo, 27 décembre, 2 h 24 : « bravo les animations sont magnifique tu t'es surpasser ») : ce n'est plus vrai depuis le 27 à 4 h 17, voir plus bas. Demandé ainsi (26 décembre, 17 h 55 et 18 h 05) : « bagarre de rue, brut, sale », « elle appuie ses coups, ça fait mal, c'est lourd ». Carré = poings et coudes, triangle = pieds et genoux, mélangés comme on veut ; R1 vers un ennemi la jette contre lui, avec un geste à part, court. Avis sur la première version (18 h 42) : « très, très moches », « il y a pas d'enchaînement ». Sa règle (18 h 46) : tout ce qui existe dans le corps à corps du premier doit exister chez elle, au même niveau de qualité, mais jamais avec les mêmes animations, et n'importe quel coup doit pouvoir suivre n'importe quel autre. Tout a donc été refait (`src/persos/deuxieme/simulation/combat/`). Avis sur cette deuxième version (19 h 09) : « c'est mieux, mais c'est pas encore exactement ce à quoi je m'attends », « encore assez rigide, surtout au niveau des » poings ; « les jambes, ça va ». Ses poings ont donc été repris (`sources-perso/deuxieme/bagarre.py` : les hanches partent d'abord, puis l'épaule, le coude, et le poing arrive en arrondi et passe à travers ; tout son corps vit autour de sa pose pendant qu'elle se bat) : vingt et un coups au sol qui partent tous de la même pose de passage et finissent sur son miroir, quatre enchaînements de cinq, une explosion qui la fait passer dans le dos, les deux coups lourds d'un appui un peu plus long (carré envoie en l'air, triangle envoie valser au loin). **Ensuite, dans l'ordre qu'il a donné à 19 h 09** : ses fins selon la situation (contre un mur, entourée, de loin, dans le dos), les coups en l'air, l'envoi en l'air, la garde, le contre, l'esquive (« il lui faut une esquive à elle »), et après les coups de grâce. Les situations (`coups-de-situation.ts` pour les neuf coups, `situation.ts` pour les choisir) : de loin, une explosion la jette sur lui ; dans son dos, elle frappe sans se retourner ; contre un mur, elle l'y écrase avant de le finir ; entourée, elle ricoche de l'un à l'autre, ou fait sauter le sol sous tout le monde. Deux petites choses ajoutées au code commun : `Mannequin.bousculer`, un coup qui le fait chanceler sans jamais l'achever, et `Mannequin.arrivee`, là où il sera quand son coup tombera (pour l'esquive). Les coups en l'air (`coups-en-l-air.ts` pour les huit coups, `en-l-air.ts` pour ce qui la porte) : après le coup lourd qui l'envoie en l'air, le coup suivant va le chercher, une paume collée au sol qui explose, le poing devant, ou la tête en bas et les deux pieds devant ; là-haut, deux coups, puis elle le renvoie au sol, d'une détonation à bout portant qui la renverse, ou en lui descendant dessus à pieds joints. Un coup lourd en l'air le renvoie au sol tout de suite. R1 rattrape au vol celui qu'elle vient d'envoyer valser. Et les coups que son élan lui donne (`coups-elances.ts` pour les huit coups, `elance.ts` pour les choisir, `lancee.ts` pour ce qu'elle fait de sa vitesse) : en tombant, le coude ou le talon devant, et le sol saute sous tout le monde ; depuis un mur, un obus la tête devant, ou les deux genoux dans la poitrine ; en glissade, elle passe entre ses jambes et l'envoie en l'air, ou renverse tous ceux qui sont sur sa route ; en pleine charge, une corde à linge, ou les deux pieds dans la poitrine et elle glisse debout sur lui. Sa garde et ses contres (`garde.ts`, `contre.ts` pour choisir le contre, `coups-de-contre.ts` pour les quatre gestes, `garde_et_contres.py` pour leurs dessins) : L1 gardé, elle rentre la tête entre ses bras et avance encore sous les coups, et un coup arrêté ne casse pas son enchaînement ; L1 pressé pile dans le jaune, même en plein enchaînement, elle arrête le coup et le même geste finit l'autre : poing contre poing et ça explose entre les deux, ses deux paumes qui claquent quand ils sont plusieurs, une paume derrière elle sans se retourner s'il est dans son dos, ou l'épaule dessous et il lui passe par-dessus. Un contre ne tue jamais, et n'est jamais deux fois le même de suite. La caméra passe un peu de côté. Son esquive (`esquive.ts`, `esquives.py` pour les sept dessins) : rond, dans un combat, une paume explose et la jette hors du coup, là où il pousse, à n'importe quel moment d'un coup, sans casser son enchaînement ; de côté elle part presque couchée, en arrière la paume lui éclate à la figure, vers lui elle roule contre son flanc et finit dans son dos, et vers celui qui est plus loin elle file au ras du sol. Dans le jaune, une vrille à plat, un recul à plat ventre dans l'air, ou un saut la tête en bas, une main sur son crâne : l'autre frappe dans l'explosion qu'elle a laissée, et en reste sonné. Sans personne à éviter, la même touche la fait glisser. Ses coups de grâce (`jauge.ts` pour la mèche, `partition.ts` pour ce que dit une scène, `scene.ts` pour la jouer, `scenes-des-poings.ts` et `scenes-des-pieds.ts`, `coups_de_grace.py` pour leurs dessins, `affichage/mise-en-scene.ts` pour la caméra) : chaque coup qui touche brûle une mèche, sous sa vie ; au bout, G, ou triangle et rond ensemble. Elle finit avec ce avec quoi elle vient de frapper, chaque scène à son tour, et une autre prend la place de celle qui n'a pas la sienne. Trois aux poings : un passage à tabac fini à bout portant ; une tornade, où elle monte en tournant sur elle-même, portée par ses explosions, et retombe sur lui en vrille ; un marteau, où elle le fait tourner par la cheville et il fauche tous ceux qui sont autour (`affichage/fronde.ts`) avant que tout parte dans la main qui le tenait. Trois aux pieds : elle l'envoie valser, le double, l'attend, le renvoie au ciel et l'écrase du talon ; un retourné, la tête en bas, et l'explosion part de son pied (`Eclat.pied`) ; un feu d'artifice, où elle lui court dessus, le mitraille sur ses mains, et ses deux pieds l'envoient éclater dans le ciel (`Contact.ciel`). Le souffle emporte ceux qui sont autour. Une petite chose ajoutée au code commun : `Eclair.teinte` (`src/affichage/rendu.ts`), la couleur des traits de l'éclair d'un choc ; sans elle, rien ne change. **Pas décidé** : les prises (à ne pas coder sans son oui) et les coups gardés (une utilisation de ses pouvoirs, à réfléchir avec lui).
- **Ses déplacements, suite** (Théo, 26 décembre) : 14 h 55, une figure doit servir le mouvement et venir de la poussée ; 15 h 42, les explosions sont des étoiles à quatre branches, jamais des nuages ; 16 h 17, R1 doit donner de la vitesse, sans blocage en l'air, avec des saltos et des vrilles que l'explosion provoque, et R2 est d'accord pour voler là où l'on regarde (plonger donne de la vitesse, monter en use, le sol et les murs rendent les forces), sans éblouir la nuit ; 16 h 48, la caméra recule avec la vitesse au lieu de rester collée à elle, et c'est elle qui donne l'impression d'aller vite, plus que la vitesse réelle ; 16 h 58, pendant R1 la caméra peine à la suivre et recule plus, mais elle reprend son suivi classique dès qu'elle s'arrête (« c'est bien comme ça ») ; 17 h 06, en vol ce sont ses explosions qui la portent, elle ne plane que de courts instants, et sans réserve elle tombe ; en l'air, jamais de pose clé qui se fige, surtout en haut d'un saut vers l'avant.
- **Ses sept vols et son dérapage refaits** (Théo, 27 décembre, 9 h 11 et 9 h 13 : « c'est deplacement la sont pas un peu bizzare ? », en montrant Renversee, Relancee, Culbute, Toupie, Bond, Virage et Volte, puis « File derape »). Ils avaient le dos creusé, les talons repliés derrière elle et une réception jambe tendue. Ils suivent maintenant les saltos mesurés dans `sources-perso/MOUVEMENT.md` : allongée au départ, groupée au milieu, ouverte avant de toucher. Mêmes durées, mêmes moments, mêmes règles : le déplacement accepté le 26 n'a pas changé. « File derape » tenait une seule pose ; elle avance à présent avec sa glissade (`gestes.ts`, `derapait`). Dans le studio, `emportee.ts` ajoute la rotation que le jeu donne à ces vols. Il a dit « Met les » à 9 h 28 : dans `main`.
- **Son éclipse, sur L1 + R2** (Théo, 27 décembre, 3 h 00 à 3 h 12). Un premier essai (un boulet de canon sur L1 + R1, une traînée d'explosions sur L1 + R2, des étincelles arc-en-ciel) a été refusé : « ça va pas du tout », « vraiment trop arc-en-ciel ». Il est retiré, et **L1 + R1 est libre** pour autre chose. À la place, un seul énorme dash : le temps ralentit, la ville s'assombrit vers le bleu nuit, ses mains s'allument puis claquent **vers l'arrière** (« pas les mains en avant »), et elle n'est plus là. Il reste des croix fines jaunes et orange, quelques rouges et roses, des arcs de lumière, et un trait doré très bref. Au sol comme en l'air, sans effet sur les ennemis, contre toute sa barre de vol. **L'image est validée** (3 h 38 : « t'as parfaitement saisi le truc ») : ne plus y toucher. Sa première route contournait les bâtiments, et « on a l'impression qu'on contrôle pas où on va » : maintenant elle va toujours tout droit là où il regarde, et passe en diagonale par-dessus les toits s'il le faut ; elle reparaît alors en l'air, avec de quoi voler un peu (3 h 40). Plus on garde R2, plus elle va loin, jusqu'à 80 m (3 h 42). Code : `simulation/eclipse.ts` (le mouvement), `route.ts` (sa route, tracée d'un coup avant de partir), `speciaux.ts` (les touches) ; à l'image, `affichage/disparition.ts`, et `rattrapage.ts` : la caméra reste sur la place vide, puis refait sa route. Outils communs ajoutés, neutres pour les autres : `ombre` dans `Eclair` (`rendu.ts`), `Consignes.suivre` (qui la caméra suit), `Presence.montrer`. Les pouvoirs de combat (L1 + carré, triangle ou rond) attendent sa réponse : ne pas les coder.
- Les lumières brèves (`src/affichage/eclats.ts`) sont un outil commun, sans rien d'un perso : n'importe quel effet éclaire ce qui l'entoure avec `loge.luire()`, à redemander à chaque image. Sans elles, rien ne se calcule.
- **On changera de perso « à un endroit bien précis »** (5 h 33), pas en plein combat. L'endroit reste à choisir avec lui. La touche P ne sert qu'à essayer.
- Dans le tableau des touches, plus bas, « en attendant le deuxième perso » à côté du dash et du rail est une piste, pas une décision : ne rien retirer au premier sans lui.

## Les attentes du deuxième perso (Théo, 27 décembre, 16 h 33)

« Sur le nouveau perso, tente des animations d'idle, en rapport un peu avec son caractère. » Premier essai **validé** (16 h 56 : « Ça me va très bien ») et mis sur `main`.

- Attente de base (`Son attente`) : déhanchée, le poing gauche sur la hanche. Après 4 s sans bouger, puis toutes les 5,5 s, un geste, chacun son tour : le poing dans la paume (deux claques), les petits pétards dans la main droite puis un regard par-dessus l'épaule, le bâillement les mains derrière la nuque.
- Code : `sources-perso/deuxieme/attentes.py` (les gestes), `src/persos/deuxieme/affichage/attentes.ts` (quand, et ce qui claque). Les instants des claquements sont les mêmes dans les deux.
- Appuis et transferts de poids repris de personnes filmées qui attendent (Carnegie Mellon 137_28, 137_41, et 111_32 pour le bâillement).
- Ses claquements à l'arrêt sont petits, sans secousse, avec un son mat (jamais écouté par Claude).

## La vraie physique des objets (demandé le 28 décembre, 5 h 33)

- **Demandé** : préparer Rapier, et « dans la salle d'essai, tu réserves une petite zone où tu mettrais plusieurs exemples d'utilisation ».
- **Décidé avant** : la physique du perso, des ennemis et des voitures de la rue reste celle du jeu. Rapier ne sert qu'aux objets : débris, choses qui cassent, choses qu'on envoie.
- **Fait, à essayer par lui** : le terrain « LES OBJETS », au fond à droite de la terrasse. Il choisira ce qu'on emmène dans la ville.

## Le menu de début (demandé le 27 décembre, 17 h 00, heure de Paris)

« Refaire un tour sur le premier écran du jeu […] un truc propre avec la sélection du perso, que ça marche à la manette, et que ça ait l'air d'un menu de début un peu classique. Juste un truc un peu mieux que ça là pour l'instant. »

- **Fait, à juger par lui** : `src/interface/accueil.ts`, `index.html` (`#accueil`), la partie « accueil » de `style.css`. Trois entrées : Jouer, Personnage, Commandes. Tout se fait à la manette, au clavier et à la souris.
- La phrase d'un perso sur cet écran est le champ `resume` de sa fiche.
- Le bouton qui lance la partie ne compte pas en jeu tant qu'il n'est pas relâché (`Commandes.oublier`).
- Pas fait : un menu pause en jeu à la manette (Start ouvre toujours les réglages, qui demandent la souris).

## La première cinématique (demandée le 28 décembre, 6 h 35, heure de Paris)

« Tu placerais […] le premier perso à l'entrée de la deuxième ville. Je pourrais interagir avec lui et il y aurait une petite cinématique en mode, les 2 personnages, se baladent, discutent, avec genre des plans qui changeraient de scène. Ils discutent en marchant dans la rue. Ensuite, genre ils sont, assis au bord d'un toit en train de discuter. » Puis : « Surtout, je veux quelque chose de fluide dans les mouvements, donc crée des animations s'il y a besoin. Je veux avoir l'impression que c'est une scène de film. »

- **Fait, à juger par lui** : `src/cinematique/`. « La deuxième ville » est comprise comme la ville au bout du pont (il n'y en a qu'une). On y joue le deuxième perso et on parle au premier.
- **Proposé** : les répliques, les plans et la durée (1 min 23).

## Le studio d'animation (premier essai demandé le 27 décembre, 3 h 44)

« On peut faire un essai, oui. Au pire, on l'améliorera après coup. »

- **Demandé** : une page à part du jeu, avec le même moteur, pour voir les animations, les coups de grâce et plus tard les cinématiques, y écrire des commentaires, bouger un peu le modèle à la main, et avoir Claude dedans. Le but : moins d'allers-retours, une qualité plus régulière. Les retouches agissent sur les valeurs du code, sans copie.
- **Pas de clé GitHub dans la page** : l'idée a été évoquée, Théo ne l'a pas acceptée. À la place, la page garde ses retouches et Claude les écrit dans le code (choix de Claude).
- **Fait, à essayer par lui** : `outils/studio/`, mode d'emploi dans son `LISEZMOI.md`. Le jeu n'a pas changé.
- **Pas encore** : les cinématiques (voir `src/cinematique/`, que le studio ne lit pas), et les retouches à la main du premier perso : le studio ne sait lire que l'écriture du deuxième.
- **Remarque de Théo, 27 décembre, 4 h 16** : il ne comprend pas pourquoi il ne peut pas toucher au premier, et trouve que les animations « sont pas du tout gérées de la même manière entre les 2 ». C'est vrai : même squelette et même moteur, mais le premier s'écrit en angles de bras, souvent à partir d'une autre pose, et le deuxième en disant où vont ses poings et ses coudes.

## Les animations de combat du deuxième perso sont à refaire (Théo, 27 décembre, 4 h 17 et 4 h 19)

En les voyant de près dans le studio : « l'épaule se casse, elle passe à travers le corps », « les poings tournent dans tous les sens », « globalement assez dégueulasse », alors que le premier est « plus fluide et logique dans la manière dont bouge un corps ». Il voulait « reprendre le squelette et les faire marcher de la même manière ». **Cet avis remplace celui de 2 h 24.** Tout a été refait depuis : voir la fin de cette partie.

- **Vérifié, il a raison** : sur 71 gestes de combat, 22 font passer un bras dans le buste de plus de 3 cm (5 sur 215 chez le premier), et les bras y vrillent environ quatre fois plus vite. La cause : `bagarre.py` place les poings, puis cherche seul comment tourner l'épaule, sans savoir où est le corps.
- **Ses jambes aussi** (4 h 20, « la jambe, elle fait le tour dans le corps ») : dans 17 gestes sur 71, une cuisse se retourne en une seule image (8 sur 215 chez le premier). `caler`, dans `animations.py`, inverse la charnière du genou quand elle tourne.
- **Demandé par lui (4 h 22 à 4 h 29)** : « que le squelette soit bon sur tous les personnages », avec toutes ses articulations et « des angles de rotation qui sont limités pour pas passer à travers tout » ; qu'il suffise de « juste mettre les poses clés », tout régler à la main « c'est pas tenable ». Dans « Contre poing », « elle met pas des vrais coups en avant, on dirait qu'elle lance ses bras ». Garder « la globalité de leur mouvement », les coups de grâce, les pouvoirs, la mise en scène. Et ne pas corriger seulement ce qu'il cite.
- **Son ordre** : 1. de vraies recherches sur le rig ; 2. refaire quelques gestes, à valider ensemble ; 3. s'ils passent, en tirer une skill très détaillée ; 4. s'en servir pour refaire toutes les animations de combat du deuxième. Les quatre sont faites.
- Avant de montrer un geste : le regarder de près, de face et de dos, pas seulement de profil ou à la taille du jeu.

### Le squelette commun

- 48 os partagés, au lieu de 45 : un **cou** à part de la tête, et un second os en haut de chaque bras (**deltoïde**, accroché au bras : ce que le jeu fait au bras, il le suit), pour que l'épaule ne s'essore pas quand le bras vrille.
- **Toutes les limites sont dans `sources-perso/articulations.py`**, pour tous les persos : une articulation freine en douceur en approchant de sa limite, et ne la passe jamais. Ce qui se règle là vaut pour tout le monde : reconstruire alors tous les modèles.
- `animations.py` pose le corps avec elles. Les jambes se calculent dans le bassin : un genou ne peut plus se retourner, et le bassin bascule quand une jambe monte plus haut que ne va la hanche.
- `tendre.py` trouve les bras du deuxième, **aux poses clés seulement** : on donne une place qui a un nom (« garde », « joue », « arme », voir `PLACES`), ou un point du monde pour ce qu'on touche. Entre deux poses, l'épaule et le coude tournent, et le poing dessine un arc.
- **Un coup de poing s'écrit avec `frappe="d"` (ou `"g"`) dans la pose qui touche.** Théo trouvait qu'elle « lance les bras » au lieu de frapper avec le poing. Mesuré sur le premier : le poing part de loin, arrive au plus vite, poignet droit, puis le bras reste verrouillé pendant que le corps pousse encore. `bagarre.py` fait tout cela seul (`ARME`, `VERROU`, `POUSSE`, `SERRE`). Aucune autre pose dans les 0,1 s qui suivent, et le retour du bras toujours plus lent que le coup : c'est un retour trop vif qui donnait l'air de lancer. Essayé sur « Grand swing », « Crochet lourd » et « Contre poing » (gauche puis droite).
- **Partir d'un vrai mouvement enregistré, jamais d'une pose inventée** (Théo, 27 décembre, 7 h 04 : « tu n'aies pas besoin d'imaginer », « le coude remonte jamais »). « Casse nez » et « Semelle » sont relevés sur deux coups d'une capture de karaté libre de droits (CC0), à dix moments, puis grossis : élan, pas, rotation, contrepoids. Dans une pose, `hanches=` dit où regardent les hanches quand elles sont en avance sur les épaules (`tour`). `releve=True` sur le geste : ses poses disent déjà ce qui part en premier, `AVANCE` ne s'ajoute pas. À vérifier : hanches, puis épaules, puis poing ; coude sous l'épaule pendant l'élan ; pied d'appui au sol. Leur durée a un peu changé dans `coups.ts` pour laisser voir l'élan ; le premier coup touche toujours en moins de 0,21 s.
- **Méthode validée par Théo le 27 décembre à 8 h 07** : « carrément plus cohérent », « plus clean, plus pro », « tu peux partir là-dessus ». Tout le reste a donc été repris le même jour, dans l'esprit de l'échantillon :
  - **Le deuxième perso** : coups de poing, coups de pied, situations, coups en l'air, contres et retours, geste par geste. Ses esquives, ses coups de grâce et ses déplacements par explosion étaient déjà cohérents avec le nouveau squelette : seuls quelques bras ont été baissés.
  - **Le premier perso** : ses gestes gardent leur mise en scène, et trois règles s'appliquent maintenant à tous, dans `animations.py` et `articulations.py`. Un coude trop haut retombe sans que la main bouge (`coude_lourd`). Dans un coup, les hanches tournent 75 ms avant les épaules (`cles(..., coup=True)`). Un bras qui ne frappe pas reste près du corps (`pres_du_corps`). Ses sauts, ses réceptions et son parcours ont aussi des bras plus bas et plus pliés.
  - **Les ennemis et les passants** ont la nouvelle course. Les ennemis choisissent leurs coudes avec leur arme : la règle du coude ne s'applique pas à eux (`Corps.coudes`).
- Un geste écrit en places (deuxième) a déjà choisi son coude : `bagarre.py` le dit avec `placeG` et `placeD`, et la règle du coude le laisse tranquille. Entre deux poses, son avant-bras sort du corps s'il y entre (`sorti_du_corps`), et un bras ne saute plus d'une image à l'autre (`etale`).
- Toute la recherche est dans `sources-perso/MOUVEMENT.md`, une source par ligne. La skill `inkbox-squelette` y renvoie.
- Sources des mouvements : karaté (CC0), parkour (Apache 2.0), Carnegie Mellon (permis dans un jeu, même vendu ; interdit de revendre les captures elles-mêmes). Les captures ne vont jamais dans le dépôt, seulement les poses qu'on en tire. `course()`, dans `animations.py`, sert aussi à la course au mur, aux ennemis et aux passants : la changer oblige à reconstruire tous les modèles.
- `python sources-perso/controler.py deuxieme` passe tous les gestes au crible en moins d'une minute : à lancer après tout changement.
- Un point visé doit être à portée : un bras tendu fait 300 depuis l'épaule. Beaucoup d'anciens coups visaient 100 à 500 trop loin, c'est de là que venaient les bras lancés n'importe comment.

## À faire maintenant

**Relais, le 25 décembre à 20 h** : Théo reprend avec le Claude du fil « Construire les systèmes de combat ». Les coups de grâce, l'esquive, le contre, la garde, les finishers, le fouet en combat et le quartier sont faits. La suite est la liste « Ensuite », dans l'ordre que Théo choisit. Il a tout essayé : « tout va bien sur les dernier ajout ».

Dans cet ordre, quel que soit le Claude :

1. Fait : la lame et les tentacules branchés, les deux branches réunies, les touches du combat (ci-dessous, à essayer par Théo). Les armes ont maintenant leurs propres gestes, onze de plus, demandés par Théo le 25 décembre parce qu'elles reprenaient ceux des poings : à essayer par lui.
2. **Commencé, demandé par Théo le 25 décembre à 0 h 32** : une grosse passe sur toutes les animations de combat, « plus coherent spectaculaire », avec autant d'animations que nécessaire. Partie par partie, chacune mise en ligne dès qu'elle est prête (« j'aime beaucoup ce systeme de push partie par partie »).
   - Tentacules : fait. « C'est top pour les coup de base sur le fouet. »
   - Lame, et réactions des mannequins : fait. « La lame c'est vraiment cool. » Finie.
   - La prise des tentacules, « toujours le meme finish qui casse completement le rythme » : remplacée par quatre fins courtes, puis il a dit « c'est vraiment top, c'est encore mieux que ce que ta fais pour la lame ». La prise ne reste que sur la touche gardée. **Les tentacules sont maintenant la référence.**
   - Les coups de poing et de pied de base, « rigide et lente en comparaison avec les nouveau » : tous refaits, six enchaînements au sol, deux en l'air, deux fins de plus. « Beaucoup mieux », « j'aime beaucoup les animations et le dynamisme ». Des retouches demandées, voir plus bas.
   - **Demandé à 1 h 29** : les coups lourds, « toujours les meme », et leur charge, « une animation trop bizzare ou le perso ce secoue ». Trois coups lourds à la lame, quatre aux tentacules, chacun avec sa charge : faits, à essayer par lui.
   - La lame, deuxième passe : **annulée par Théo** à 2 h 56, après avoir réessayé : « oublie l'amélioration de la lame au final j'ai retester c'est bien comme ca ». Ne plus y toucher. Sa règle pour tout le reste, à 2 h 55 : « le tout doit rester fluide est coherent faut pas trop en faire », et une arme ne doit pas être au-dessus de l'autre.
   - **Demandé à 1 h 21** : refaire la course de base du perso, « trop rigide pas naturel et pas cool comparer au reste ». Marche, course et sprint refaits : faits, à essayer par lui.
   - **Demandé à 1 h 56** : au corps à corps, « sur certain enchainement ca ralentit », et les coups en l'air sont « a revoir ». Le rythme est maintenant le même d'un bout à l'autre d'un enchaînement, les sept coups en l'air sont refaits, et la caméra se met de côté pendant qu'il se bat en l'air (choix de Claude) : faits, à essayer par lui.
   - Les coups de grâce et l'esquive : faits.
3. La liste « Ensuite ».

Quand Théo demande une chose nouvelle, « pas la peine de te jeter dessus ajoute simplement a la liste des chose a faire » (25 décembre, 1 h 57). Le travail en cours continue.

### 1. L'esquive

Théo la trouve « assez brouillon visuellement ». La direction ci-dessous lui va (« ça m'a l'air pas mal »).

- **Bug corrigé** (`menace.ts`, branche `claude/project-thread-v05nbm`) : le coup d'un ennemi trompé par une esquive parfaite ne porte plus jamais.
- **Pourquoi c'est brouillon** : ses jambes, la traînée, l'éclaboussure et l'ennemi sont noirs au même endroit ; il a la tête en bas dans les trois esquives ; en arrière, il cache l'ennemi ; la parfaite a le même geste que l'ordinaire.
- **Esquive normale** : courte et nette. Un pas glissé très vif, le buste qui s'efface, toujours face à l'ennemi, jamais la tête en bas. Un seul trait de pinceau, violet ou blanc, sans éclaboussure ni flaque noire.
- **Esquive parfaite** : le moment grandiose. Le salto, un très bref temps suspendu, son corps se fond en encre et le coup le traverse.
- **Caméra** : un léger décalage de côté, pour que le perso ne cache pas l'ennemi.
- Montrer les animations en vidéo à Théo avant de les brancher.

### 2. Les touches du combat (le premier perso)

**Décidé** : deux boutons d'attaque, X rapide et Y arme. Y ne change donc pas de forme.

**Codé, à essayer** : tout le tableau, et garder Y pour un coup lourd (« peut-être »). Choix de Claude, pas confirmés : les armes ne coûtent plus d'encre et n'ont plus de jauge ; un coup rapide fait rentrer l'arme ; le rail est sur V.

| Intention | Manette | Clavier et souris |
| --- | --- | --- |
| Coups rapides ; gardé : envoyer en l'air (inchangé) | X / carré | Clic gauche |
| Attaque de l'arme en main ; gardé : coup lourd, qui part quand on lâche | Y / triangle | Clic droit |
| Se protéger (garder) ; dans le jaune : contrer (« le feeling sur L1 est pas mal ») | LB / L1 | X ou clic molette |
| Finisher, barre pleine (demandé par Théo : « triangle rond ») | Y + B / triangle + rond | G |
| Changer d'arme, même au milieu d'un combo | Croix haut (« pas dramatique ») | A ou molette |
| Fouet ; en combat, un appui : filer sur l'ennemi et le frapper ; gardé : l'attirer (demandé par Théo) | RB / R1 | E |
| Son territoire d'encre : l'ouvrir ; dedans, l'arme en sort, ou il y plonge (Théo, 25 décembre, 21 h 26) | LB + X / L1 + carré ; LB + Y / L1 + triangle, LB + B / L1 + rond | X ou clic molette gardé, et clic gauche ; clic droit, ou Ctrl |
| Course d'encre (garder) | RT / R2 | Maj |
| Esquiver, glisser, lâcher | B / rond | Ctrl ou C |
| Sauter ; gardé : planer | A / croix | Espace |
| Dash, en attendant le deuxième perso | LT / L2 | F |
| Rail d'encre, en attendant le deuxième perso | Croix, bas ou droite | V |

- Un coup part dès l'appui ; garder prolonge et arme le même geste. Sinon, chaque coup normal aurait un retard.
- X et Y se mélangent librement dans un même enchaînement.
- Une esquive annule la charge.
- Prévoir de pouvoir choisir ses touches : sur un clavier QWERTY, avancer en glissant avec Ctrl fait Ctrl + W, qui ferme l'onglet.

**Ses touches à elle** : carré / clic gauche les poings, triangle / clic droit les pieds (sur une garde, la semelle l'enfonce), un appui un peu plus long sur l'un ou l'autre un coup lourd, R1 / E sa propulsion, ou son bond si un ennemi est devant elle, R2 / Maj charge et vol, rond / Ctrl la glissade, qui coupe n'importe quel coup. L1 et L2 sont libres. L1 gardé avec R2 : son éclipse (clavier : X et Maj). L1 avec R1 est libre.

## Le grappin (demandé par Théo le 25 décembre à 22 h 56 ; **validé** le 26 à 0 h 20)

- **Pas de spam** : « on doit pas pouvoir le spam pour bouger ». Son fouet se reforme en 0,5 s après chaque vol (réglage « Fouet : temps entre deux »). Un premier essai à 1,5 s était trop long : « le délai devrait être raccourci, genre 0,5 s » (23 h 26). Jamais d'attente sur un adversaire.
- **La propulsion vers l'avant** : « la propulsion doit nous envoyer vers l'avant avec plus une sensation de propulsion, là ça envoie presque vers le haut que vers l'avant ». Un premier essai, presque à plat (9° au départ), a été refusé à 23 h 26 : « c'est trop vers l'avant, prends le jeu Spider-Man comme exemple ». Maintenant, un arc entre l'ancien et celui-là : il se ramasse sur le bord et bondit (23°). Le vol du fouet lui-même est plus couché aussi.
- **La forme du saut** : « je préfère la forme du saut de la première version » (26 décembre, 0 h 03). C'est celle d'avant le 25 au soir, choisie sur image : il bondit les bras jetés vers l'avant, puis s'ouvre. Ont été écartés : à plat ventre, suspendu les bras en croix, et la grande foulée bras pliés.
- **Pas de bras en croix** : il flottait en haut de l'arc les bras grands ouverts, « ça fait ridicule » (23 h 49). Après le bond, ses bras reviennent près de lui dès le haut de l'arc, et y restent jusqu'à l'atterrissage. Pendant le vol vers le bord aussi. La longue chute, partout dans le jeu, avait la même pose : elle a changé aussi. Le saut courant les ouvre encore un peu en redescendant : à lui de dire.

## Ensuite, un par un

1. **Le contre** (demandé par Théo ; codé le 25 décembre, à essayer par lui). Sur sa propre touche, à l'essai : pile dans le jaune, il dévie le coup et enchaîne, différemment selon l'arme. Marteler ne marche pas. Gardée, la touche protège (demandé par Théo). Demandé ensuite, et fait, à juger par lui : plusieurs animations de contre bien à elles pour les poings, la lame et les tentacules, comme dans Spider-Man, « sinon ça va être redondant ». Neuf en tout. Puis : les contres ne doivent pas tuer (« on pourrait juste contrer en boucle »), l'autre tombe sur le dos, sonné, et se relève. Dans les Spider-Man, le contre n'existe que dans le 2. Plus tard, L1 gardé avec un autre bouton : des combinaisons à trouver avec lui.
2. **Les finishers** (demandés par Théo le 25 décembre à 13 h 28 ; faits, trois par arme, **validés** : « tout ça c'est top, on est bien sur les finishers »). Triangle + rond, avec une petite barre à charger. Ses règles :
   - « Presque des mini cinématiques de combat », avec la caméra qui se place, et « des trucs très stylés ».
   - « Il faut pas d'interruption » : on reste dans le rythme du combat, donc jamais de pose à la fin.
   - Rapides, explosives, impressionnantes. L'empalement à la lame, « un peu lent, pas très explosif, pas très impressionnant », a été remplacé.
   - Chaque scène a ses propres gestes, et les poings autant de soin que la lame. Il voit tout de suite quand ce sont « les anciens finishers avec une caméra replacée ».
   - Jamais le perso qui tourne sur lui-même en donnant des coups de pied : « on dirait qu'il fait l'hélicoptère ».
   - Il aime la rafale de petits coups de poing (« très stylé »), le smash au sol à pieds joints (« très cool »), et la tempête et l'éclair à la lame.
   - Le moteur de ces scènes ne sert qu'aux combats, pour l'instant.
   - À lui demander : la riposte à mains nues contre plusieurs (« Riposte helice ») est un tour en l'air, la jambe à plat. Il n'en a pas parlé, mais elle ressemble à ce qu'il n'aime pas dans les finishers.
3. **Le fouet dans les combats** (demandé par Théo le 25 décembre à 16 h 03 ; fait, à juger par lui). Il ne doit plus « piller le décor » : en combat, les ennemis d'abord. Un appui, on va sur eux avec un coup ; gardé, on les attire, et on doit sentir leur poids : le perso tire de tout son corps, « un peu comme avec le grappin ».
4. **Son territoire d'encre** (« L'encre au sol », choisie par Théo le 25 décembre à 21 h 08, puis revue avec lui à 21 h 26). Fait, à essayer par lui. L1 + carré ouvre le territoire, contre deux gouttes, « comme une extension de territoire de Jujutsu Kaisen ». L1 + triangle, dedans : son arme sort sous celui qu'il vise ; elle ne pose plus la flaque, sinon L1 + carré ne servait à rien. L1 + rond, dedans : il plonge et surgit dans le dos de celui qu'il vise. L'idée à garder : « qu'il ait l'impression d'augmenter ses pouvoirs en étant dans la flaque ». À 21 h 40 : « je pense qu'on devrait transformer le perso dans son territoire ». Une première version, son modèle noir en couleurs inversées avec une crinière en tubes, a été refusée à 21 h 46 : « le modèle 3D que tu as fait est dégueu, refais-moi ça au propre ». Refait, à essayer par lui : un vrai modèle, sculpté d'après ses dessins (crinière blanche trempée dans l'encre comme un pinceau, visage d'encre aux grands yeux, squelette sur tout le corps, griffes). Donc : rien d'assemblé dans le code pour son corps, tout passe par le modèle. À 22 h 33 : « on dirait que les mèches devant flottent, c'est bizarre ». Refaites, collées au front et aux joues. Le territoire remplace « Traverser le groupe », refusé : « on dirait juste d'autres finish ». Ce qu'il attend d'un pouvoir : changer la façon de se battre, pas une belle attaque de plus.
5. **Plus d'enchaînements et de différences dans la chorégraphie** (demandé). Proposé : une attaque propre à chaque esquive ; une pause avant d'appuyer donne une autre suite ; des suites de trois à six coups ; un coup de transition au changement d'arme.
6. **Lier les mouvements au combat** (demandé ; choisi par Théo le 25 décembre à 20 h 04, avant les coups spéciaux). Fait, à essayer par lui, sans touche en plus : frapper en tombant écrase le sol, avec un geste par arme ; en course d'encre, il percute le groupe ; depuis un mur, il plonge le pied en avant ; en glissade, il fauche et les fait décoller. Pendant la traction du fouet, coup de pied lancé : fait. Après un coup qui touche, tout déplacement peut partir aussitôt.
7. **De vrais ennemis** (demandé par Théo le 26 décembre à 16 h 25 ; faits, à juger par lui). Ses mots :
   - « Comme pour les PNJ, il faut leur faire un dossier de personnages séparé, et ils vont partager un grand nombre d'animations. » Plusieurs modèles, « pas forcément basés sur le nôtre ».
   - Des armes : « un couteau, une batte, un bout de tuyau, des poings américains, des trucs qui montrent qu'ils sont dangereux », avec les animations en conséquence.
   - Un comportement : « nous taper, agresser des civils, les attraper pour donner un peu plus de réalisme aux scènes qu'il y a dans la rue, la fuite, le fait d'avoir des attaques, le fait qu'eux puissent se mettre en garde ». « Il y a une grosse profondeur à amener. »
   - Fait : cinq modèles, quatre armes et les poings, treize bandes dans les ruelles, et le quartier de combat repeuplé. Ils restent au sol une fois battus. Seuls les trois mannequins de la salle d'essai sont encore en encre.
   - Après essai (26 décembre, 18 h 07) : « c'est pas mal ». **Pas de barre de vie visible**, « un peu comme dans les jeux Spider-Man » : « on va juste les taper jusqu'à qu'ils meurent ». Mais « une barre de vie cachée » : quelqu'un qui devrait être K.-O. ne doit plus pouvoir être repris dans un enchaînement. Et : « je les trouve pas très dangereux », « j'ai pas l'impression qu'ils représentent vraiment une menace ».
   - Fait, à juger par lui : la vie cachée ; achevé, plus rien ne le relance, et s'il reste de la vie, il se relève. Le héros a une vie ; à zéro, il repart du dernier endroit tranquille. Elle remonte après 4 s sans coup, et d'un coup avec une esquive parfaite, un contre ou un ennemi achevé. Ils frappent bien plus souvent, parfois à deux ; à mains nues, un coup ordinaire n'arrête pas leur attaque. Réglages « Force de leurs coups » et « Ils attaquent à deux ».
   - Après essai (18 h 47) : le signe « va devoir être mis sur les ennemis », « c'est l'ennemi qui va indiquer qu'il est en train de taper » : « petite aura bleue autour de sa tête, et jaune quand il va faire un coup qu'on peut faire une esquive parfaite. Ou rouge si le coup est imparable ». Et l'encre au bord de l'écran pour montrer la vie, **refusée** : l'encre est au premier perso, « sur le deuxième personnage qui a des pouvoirs d'explosion », « c'est pas une bonne idée ». Donc : ce qui est commun à tous ne prend le style d'aucun perso.
   - L'aura en flammes cernées d'encre, **refusée** (19 h 08) : « vraiment dégueulasse ». Il veut « une aura un petit peu transparente, un truc un petit peu joli, genre bien fait ». Refaite en lueur douce, sans trait, derrière sa tête, et **validée** (19 h 39, « pas mal, je valide l'effet ») : l'effet doit éclairer, pas être dessiné comme un objet.
   - Fait, à juger par lui : l'aura sur la tête de celui qui frappe ; un coup sur deux à la batte et un sur quatre à mains nues est imparable, toujours le même geste (ni garde ni contre, il faut l'esquiver) ; ceux que le joueur voit attaquent en premier. Une petite barre de vie en haut à gauche, qui se cache quand elle est pleine.
   - Proposé, **attendre son oui** : des armes à feu à petite dose, un seul tireur dans les plus grosses bandes, avec une ligne de visée qui prévient et une esquive au bon moment.
   - Pas encore fait : des vagues, des ennemis qui grimpent. Les coder pour viser plusieurs joueurs. Pas de troisième arme pour le héros avant son avis.
8. **Des événements dans la ville** (choisis par Théo le 26 décembre à 19 h 39 : « Braquages, courses-poursuites, bandes qui tiennent un coin de rue : tu te balades et il se passe toujours quelque chose »). Partie par partie :
   - Le braquage d'une boutique : fait, à juger par lui.
   - La course-poursuite en voiture : faite, à juger par lui.
   - Les bandes qui tiennent un coin de rue : six coins à libérer, faits, à juger par lui. Le nombre libéré n'est pas gardé quand on recharge la page : à lui demander.
   - Le vol de sac (22 h 50) : « il faudrait pas juste qu'on touche le gars, mais qu'on le mette KO », puis rapporter le sac. Fait. Le chat a un nouveau modèle, l'ancien n'était « vraiment pas très joli ». À juger par lui.
   - Les gestes et les objets (27 décembre, 19 h 37) : « le sac qui flotte à côté des voleurs ou à côté de nous, c'est dégueulasse », le chat aussi, et le sac du braquage est « un espèce de truc violet horrible ». Il veut de vrais modèles de sacs, et des animations pour ramasser, porter et rendre. Fait, à juger par lui : **plus aucun objet ne flotte, il est toujours tenu par quelqu'un ou posé au sol**.
   - La carte (22 h 56) : une grande carte à ouvrir, et **pas de minimap**. À la place, un seul point rouge, « pas tout le temps actif » : seulement quand il se passe quelque chose, pour dire où, et il s'en va dès qu'on est assez proche. Fait, à juger par lui.
   - **Idée, à ne pas coder sans son oui** (22 h 50) : en course-poursuite, arrêter la voiture avec ses pouvoirs, de 3 manières, « comme Spider-Man », puis ils sortent et on les bat, parce qu'ils ont volé quelque chose. Proposé : par-dessus (sur le toit, frapper le moteur), par-derrière (la retenir en se faisant traîner), par-devant (l'arrêter net). Les mêmes trois pour tous, chacun avec ses pouvoirs.
   - **Une seule touche** (27 décembre, 20 h 52), après essai : « le fait que ce soit avec L1 et R1, ça j'apprécie pas. […] on ait juste besoin d'appuyer sur une touche […] un truc au-dessus de la voiture […] la touche du device utilisé […] si on se trouve au-dessus, on fait exploser le moteur, si on se trouve devant, on arrête la voiture. Et peut-être qu'on pourra en ajouter un ou 2 autres. » Fait avec △ / Y / F, et deux manières de plus (par derrière, sur le flanc). À juger par lui.
   - **Après les avoir vus au studio** (27 décembre, 21 h 51) : explosions à la mesure du geste, qui montrent le pouvoir sans cacher la voiture ; aucun bras à travers le corps. La poussée procédurale des bras (`affichage/bras.ts`) est coupée face à une voiture : les bras sont ceux du dessin. Pour juger un bras, mesurer dans le rejeu, pas seulement le clip seul.
   - **Ses explosions, refaites** (27 décembre, 22 h à 22 h 45), et mises dans le jeu : « des étoiles seules, ça manque du côté feu ». Références envoyées : flamme en aplats du rouge sombre au jaune pâle, masses en bouillons, longues langues, et une fumée qui **prend la direction de l'explosion et a du souffle**. Refusés : braises en losanges ou en gouttes, point net qui clignote, petits nuages de fumée ronds (« dégueulasse »). Toujours à la mesure du geste.
   - **Le feu et la fumée sont permis** (30 décembre) : « j'avais dit : jamais de fumée et de feu. Alors ça […] on n'a plus besoin de […] rester dessus ». Les passages plus haut qui l'interdisent ne valent plus.
  - **La nuit** (27 décembre, 23 h) : les explosions éblouissaient, et les têtes avaient un contour plus clair que le visage (« effet dégueu »). La nuit, le trait d’un perso reste noir, à peine brun aux cheveux ; le bord aux couleurs des néons ne se pose que sur les tissus presque noirs ; le souffle d’une explosion éclaire la rue bien moins fort (`nuit.frag.glsl`), et sa flamme brille moins (`ADOUCIE`).
   - **Puis son oui pour le deuxième perso** (27 décembre, 19 h 37) : « juste se poser sur le toit pour qu'il s'arrête, c'est nul », « une ou deux manières, que ce soit pas hyper redondant ». Fait, à juger par lui : de face à deux paumes, et le moteur crevé d'une main. Pour le premier perso, rien n'est décidé : lui demander.
