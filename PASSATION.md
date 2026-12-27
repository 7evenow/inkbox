# Passation d'Inkbox

À lire en entier avant de toucher au code. Le `README.md` donne le détail des touches, des pouvoirs et des dossiers.

## Où reprendre

- **Dernière version** : `main` contient tout (27 décembre, 1 h 42) : la ville et ses événements, et le deuxième perso au complet (déplacements, combat, garde, esquive, coups de grâce). Ses animations de combat sont validées (« magnifique »). La suite, avec lui : ses coups gardés, ou la liste « Ensuite » de `CONSIGNES.md`. Théo ne teste que la version publique : il aime qu'on y mette chaque partie dès qu'elle est prête (« push le sur la version public », « Mets en ligne partie par partie »).
- **Les persos sont séparés** (demandé par Théo le 26 décembre à 3 h 20 et 3 h 52 : « on fait un perso, on lui donne ses pouvoirs, et c'est à lui »). **Lire `src/persos/LISEZMOI.md` avant de toucher à un perso ou d'en ajouter un** : tout y est.
  - Un dossier par perso dans `src/persos/`, et une fiche (`index.ts`) qui dit où sont ses pouvoirs, ses animations, ses sons, son HUD, ses touches et ses réglages. Le jeu ne lit que la fiche du perso choisi. La base ne garde que la course, les sauts, la glisse et les prises, plus la ville et les adversaires.
  - **Les chemins cités plus bas datent d'avant.** Ce qui est au premier a gardé les mêmes noms, mais sous `src/persos/premier/` : `simulation/combat/`, `simulation/pouvoirs/`, `affichage/`, `interface/`, `son/`. Ses tests sont dans `tests/premier/`. Quand une classe était coupée en deux, la moitié commune est restée à sa place, et la sienne s'appelle `…DuPremier` (`GestesDuPremier`, `VueDuPremier`).
  - `perso.glb` n'existe plus : `npm run decouper-premier` en fait trois, les mouvements communs, les mannequins, et le premier.
  - **Le premier n'a pas changé** : 400 parties au hasard et 16 800 images avec leurs sons, rejouées avec l'ancien code puis le nouveau, sont identiques. Une seule différence voulue : quand il touche un mannequin, un trait les sépare toujours, sur quelques pixels. Les outils qui comparent sont dans `/mnt/project-files/combat/outils-essai/trace/` (`lancer.sh` et `comparer.cjs` pour les parties, `b.sh` pour les images), contre l'ancien code (`git archive f8d26ef`).
  - En changer en plein mouvement marche, mais Théo a prévu un endroit précis pour ça (5 h 33) : la touche P n'est là que pour essayer.
  - **Relu par l'autre Claude le 26 décembre vers 6 h 15**, à la demande de Théo : code, tests, 600 parties et 792 images comparées, 1 000 changements de perso au milieu de toutes les touches. Rien à redire, sauf un point corrigé : ses matériaux restaient en mémoire à chaque départ (1 Mo par aller-retour). `Loge.fermer()` les rend maintenant, sauf un par nuanceur, pour ne rien recompiler quand il revient (`Rendu.rendre`).
  - Corrigé à 6 h 30, vu par Théo : le premier arrivait sans ses bras, jusqu'à ce qu'il se serve d'une arme ou de son encre. Un perso reçoit maintenant « retour » en entrant en jeu (`Presence.entrer`), et un test vérifie que chacun arrive comme il réapparaît.
- **Le premier quartier, en vraie taille** (26 décembre, demandé à 15 h 16, sa demande est dans `CONSIGNES.md`), à juger par lui. Il remplace le carrefour, à la même place, au bout du pont : 400 m sur 400, 43 carrefours, environ 240 immeubles.
  - `ville/grand-quartier/` : `plan.ts` (les rues, les seules mesures à changer pour tout redessiner), `immeubles.ts` (pâté par pâté, avec sa `vie` : restos, sorties, centre, logements, ateliers), `facades.ts` (ce qui s'accroche aux murs et aux toits, choisi selon ce que la façade a devant elle), `chaussees.ts`, `lieux.ts` (place, tour, parc, parking, chantier), `metro.ts`. Coordonnées du plan : `u` et `v` depuis l'arrivée du pont.
  - `ville/reseau.ts` déduit la forme des carrefours d'une simple liste de rues (`Ville.rues`). Les voitures et les passants s'en servent aussi : dessiner une rue suffit pour qu'elle vive.
  - Les 11 voitures et les 20 passants vivent autour de lui. Trop loin, ils s'en vont, et reviennent là où il ne les voit pas (`simulation/rue/cachette.ts`). Une voiture n'entre dans un carrefour que si elle a la place d'en sortir (`tientApres`).
  - Le métro : `simulation/metro.ts` et `affichage/rames.ts`. Une rame par voie, on peut monter dedans et dessus, elle freine devant lui. Autour du tunnel, de la terre invisible, sinon un dash à travers le mur tomberait sous la ville. Sous terre, ni pluie ni sol mouillé.
  - `tests/grand-quartier.test.ts` : chaque gouttière mène au toit, chaque rue s'arrête dans le noir, on prend le métro d'une station à l'autre. `tests/premier/n-importe-comment.test.ts` y lâche aussi des robots.
- **La nuit** (26 décembre, demandé à 6 h 46, le détail de sa demande est dans `CONSIGNES.md`). À juger par lui, et la fluidité chez lui n'est pas connue.
  - La ville : `ville/rue.ts` (de quoi bâtir une rue : immeuble, escalier de secours, vitrine, enseigne, lampadaire, câble) et `ville/grand-quartier/`. Une enseigne donne ses boîtes, son mot et sa `Lampe`. Autant de lampes qu'on veut : 32 sont allumées à la fois (`affichage/places.ts`).
  - L'heure : `affichage/ambiance.ts`, d'après la zone `nuit` de la ville. Réglages « Ambiance » dans le panneau : nuit partout, néons, brume, pluie, sol mouillé.
  - La lumière : `affichage/nuit.ts` et `nuanceurs/nuit.frag.glsl`. L'image du jour est rallumée après coup, pixel par pixel : aucun matériau de perso n'a changé. Chaque lampe a son ombre du décor, refaite seulement quand elle prend la place d'une autre, et les trois qui éclairent le plus le perso ont aussi la sienne. De jour, rien de tout ça ne tourne.
  - Ce qui brille le dit dans l'alpha de l'image (1 : rien). Un nouvel effet qui doit briller la nuit écrit un alpha plus bas, sans mélange.
  - Les reflets du sol : `nuanceurs/reflets.frag.glsl`, calculés à la moitié de la taille de l'image. Les halos des lampes : `nuanceurs/halos.frag.glsl`, au quart. `agrandir` (`lampes.glsl`) les remet à la taille de l'image en comparant les distances, pour ne pas déborder d'un objet à l'autre. Flaques et pluie : `nuanceurs/mouille.glsl`, glissé dans la composition la nuit seulement.
  - Le poids de la nuit : une image de nuit coûtait environ trois fois celle du jour. Tout calcul par lampe ou par rayon en pleine taille se paie sur un écran Retina : le faire en petit. `Nuit.trier` ne garde que les lampes visibles, et l'ombre d'un passant s'arrête à 17 m.
  - La finesse automatique (`affichage/nettete.ts`) part de ce qui se voit vraiment (nombre de pixels plafonné), essaie trois baisses avant de conclure que l'écran est lent, et remonte quand il y a de la marge.
  - **Ce qui y vit** : `simulation/rue/` (feux, voitures, passants ; tout s'arrête quand il est à plus de 35 m du quartier) et `affichage/rue/`, `son/rue.ts`. Une voiture est un solide mobile (`terrain.mobiles`) : on peut sauter dessus et rouler avec elle. Elle freine pour le feu, pour lui, pour un passant ou une autre voiture, et klaxonne s'il la bloque. Leurs phares sont cinq lampes de plus, sans ombre du décor. Un passant est un corps de mannequin habillé (`passants.ts`), jamais un adversaire.
  - **Les voitures** ont leur dossier, `src/voitures/` (voir son `LISEZMOI.md`) : huit modèles qu'on reconnaît à leur silhouette, construits une fois au chargement, environ 11 000 triangles chacun, avec une ombre plus simple. Rareté et tailles : `simulation/rue/modeles.ts`.
  - **Pas d'arrêt en entrant dans la nuit** : `Partie.chauffer`, avant la première image, dessine une fois tout ce qui existe, de nuit. Tout nouvel effet posé par `Loge` avant ce moment en profite.
  - Une voiture **réserve le croisement** avant d'y entrer (`auCroisement`) et ne s'y arrête plus pour une autre : avant, deux voitures pouvaient s'y attendre pour toujours. Les piétons ont leur propre temps de feu, où toutes les voitures attendent.
  - Sur un sol mouillé, `poussiere.ts` fait jaillir de l'eau (`eclaboussures.ts`) aux mêmes moments que la poussière.
  - **Les événements au hasard** : `simulation/rue/hasards.ts` en choisit un à la fois (le premier après 12 s, puis toutes les 15 à 32 s, jamais deux fois le même de suite). Chacun est un `Incident` (`incident.ts`) ; pour en ajouter un, l'écrire et le donner à `Hasards` dans `rue.ts`. `repere` : là où l'image met le « ! » rouge.
    - **Les PNJ** ont leur dossier, `src/pnj/` (mode d'emploi : `LISEZMOI.md`), comme les persos principaux : pièces à mélanger, couleurs, gestes partagés selon ce qui leur arrive. Modelés dans `sources-perso/pnj/` avec les mêmes outils que les deux persos : environ 13 500 triangles chacun au lieu de 29 000. Une première version, cousue dans le code, a été refusée par Théo le 26 décembre : « on dirait qu'ils sont faits en pâte à modeler ». Tout ce qui a un visage doit venir des mêmes têtes, mêmes yeux et mêmes mèches que les persos principaux.
    - **Les ennemis** ont le leur, `src/ennemis/` (mode d'emploi : `LISEZMOI.md`) : cinq modèles, leurs armes et leurs gestes, modelés dans `sources-perso/ennemis/`. Les moules se passent leurs mouvements : base, mannequin, ennemi, PNJ. Un mannequin de la ville qui a une `arme` est quelqu'un de la bande ; sans arme, il reste en encre. Le comportement est dans `src/simulation/ennemis/` ; les distances du passant tenu par le col doivent rester les mêmes dans `agression.ts` et `animations_ennemis.py` (`COL`).
    - **La vie** : celle des ennemis est cachée, dans `src/simulation/ennemis/vie.ts` (combien ils en ont, ce que prend chaque coup) et `Mannequin.subir`. Pour savoir si un coup a achevé quelqu'un, lire `lui.vaincu` ; `adversaires.achever` ne fait rien s'il va se relever. Une scène qui doit l'achever appelle `lui.condamner()` avant `recevoir`. Celle du perso est à tous les persos : `jeu.vie` (`src/simulation/vie.ts`), montrée par `src/interface/barre-de-vie.ts`, commune et sans le style d'aucun perso. Un perso n'a qu'à appeler `jeu.vie.gagner(BIEN_JOUE)` quand il évite un coup au bon moment, et à redéfinir `encaisser(jeu, dx, dz, force)`.
    - **L'aura d'un coup** (`src/affichage/alertes.ts`) : bleue, il va frapper ; jaune, une esquive serait parfaite ; rouge, imparable (`IMPARABLES` dans `src/simulation/ennemis/armes.ts`). Elle ne jaunit que si le perso sait esquiver parfaitement : il redéfinit `get parfaite()` dans ses `Pouvoirs` (en secondes, 0 par défaut). Le deuxième perso n'a pas encore d'esquive : pour lui, elle reste bleue.
    - `braquage.ts` : quatre encagoulés (`surgit: 'braquage'`) brisent une vitrine choisie parmi `COMMERCES` (`facades.ts`), là où le joueur ne la voit pas. Deux la vident, deux font le guet, le commerçant appelle, l'alarme sonne. Le premier porte le sac : battu, le sac tombe et le butin est sauvé dès que plus personne ne le défend ; s'il s'enfuit (sac plein après 42 s, ou presque toute la bande à terre), le signe rouge le suit et il faut le rattraper. La vitrine reste cassée jusqu'à ce qu'on soit loin. Seulement si `seBat`.
    - `poursuite.ts` : une voiture de la circulation, hors de vue, prend la fuite (`Voitures.prendreLaFuite`, `filer`) : elle grille les feux, double par l'autre voie, dérape, et ne percute jamais personne ; les autres freinent pour la laisser passer. Sa vitesse dépend de la distance du joueur, pour qu'elle reste rattrapable. Sauter près d'elle suffit pour s'y accrocher (`accrocher`), un autre saut le libère. Tenir 2,4 s dessus (un atterrissage lourd compte plus) la fait piler en travers ; trois encagoulés en sortent. S'il ne sait pas se battre, ils détalent : l'événement marche avec tous les persos. Ensuite la voiture redevient ordinaire. `equipe.ts` : ceux de la bande qu'un événement fait venir.
    - `coins.ts` : pas un incident, c'est toujours là. Six coins (`TENUS` dans `grand-quartier/bandes.ts`), tenus par deux équipes de six qui se les partagent : elles s'installent à 80 m du joueur (on ne les voit qu'à 70). Tous battus ou en fuite, le coin est libre pour toute la partie (pas gardé si la page est rechargée), la vie remonte, `interface/annonce.ts` l'écrit. Drapeau au crâne, puis fanion clair : `affichage/rue/coins.ts`.
    - `agression.ts` : trois mannequins `surgit: 'agression'` autour d'un passant. Seulement si le perso sait se battre (`pouvoirs.seBat`, faux par défaut, donc jamais avec le deuxième).
    - `vol.ts` : un voleur arrache un sac et fuit dans les rues, à 8 m/s. C'est quelqu'un de la bande (le premier des agresseurs, seul) : frappé, il se relève et repart ; KO, il lâche le sac, qu'il faut ramasser et rapporter à la victime (Théo, 26 décembre, 22 h 50). Devant un perso qui ne sait pas se battre, le toucher suffit pour qu'il le lâche.
    - `chat.ts` : un chat au bord d'un toit (`rues.perches`), à ramener à celui qui l'appelle. Pour tous les persos. Son modèle (26 décembre, au soir) vient de `sources-perso/chat/construire_chat.py` ; il est assis, sur son propre squelette, sans animation dans le fichier : c'est `affichage/rue/chat.ts` qui le fait respirer, regarder, cligner des yeux, miauler et balancer la queue.
    - `remise.ts` : prendre un objet et le rendre. Deux mouvements communs, `mouvements/ramasser.ts` et `mouvements/donner.ts`, portent les gestes ; lancé, il cueille le sac sans s'arrêter. Dans la table, ils sont **après** « saut de chat » : placés devant, ils bloquaient les pouvoirs.
    - À l'image : `src/objets/` (les deux sacs, faits par du code), `affichage/rue/{sac,sangle,tenue}.ts` (l'objet s'attache aux mains ou au buste, la sangle fait le tour du corps de n'importe quel perso), `affichage/fardeau.ts` (ce que porte le héros). Les gestes viennent de `sources-perso/rue/`, dans `affichage/rue/gestes.glb` : `python sources-perso/rue/construire_rue.py`, puis `npm run alleger-gestes`. Un objet qui se déplace a `loin.z = 0`, sinon l'air le blanchit.
    - Où ça se passe (26 décembre, au soir) : `interface/repere.ts`, le point rouge sur l'image, rangé au bord quand il faut se tourner (`viser`) ; il s'efface à 17 m et ne revient qu'à 26 m. `interface/carte.ts`, le plan du quartier dessiné d'après `Rues` (N, ou le pavé tactile de la manette) : tant qu'il est ouvert, `principal.ts` n'avance plus la partie et le son est en pause. Un événement de plus y apparaît tout seul, avec son `nom` et son `repere` ; un lieu de plus : une ligne dans `surLaCarte`, dans `grand-quartier/index.ts`.
  - Pour le regarder sans carte graphique : `outils-essai/nuit.cjs "nom:x,y,z,cap"`, ou `rue.cjs "nom:x,y,z,cap,secondes"` pour laisser vivre la rue avant la photo.
- **La caméra, corrigée** (26 décembre, demandé à 14 h 38), à juger par lui :
  - Elle tremblait près des murs parce qu'elle mesurait sa place **après** être passée par-dessus son épaule : elle s'y croyait libre, redescendait, et recommençait à chaque image. Dans `camera.ts`, tout se mesure maintenant depuis la place qu'elle aurait sans ça (`base`, `place`). **Ne jamais faire dépendre une mesure de ce qu'elle vient de décider.** Elle attend aussi un peu avant de reculer (`Recul`), et ne se décale le long d'un mur que si elle y gagne.
  - Pendant un finisher (`scenes.ts`), elle garde ses plans tant que la place est libre. Sinon `choisirSaPlace` tourne autour d'eux ou monte, pour les voir tous les deux. `garderDehors` l'empêche de traverser un mur ou le sol entre deux places.
  - Ce qui est en l'air a maintenant un dessous (`decor.ts`) : les auvents et les cylindres n'en avaient pas. `decor.test.ts` vérifie que chaque forme est fermée.
- **La ville se charge par morceaux** (26 décembre, après-midi) : `affichage/morceaux.ts` et `affichage/places.ts`. Un élément ajouté à la ville en profite sans rien faire. Tout est dans `CONSIGNES.md`, « Garder une grande ville fluide ».
- Partir de `main`, et travailler sur `claude/project-thread-v05nbm`, la branche commune. Ne fusionner la suite que si Théo le dit.
- Deux Claude en relais, un seul à la fois. Lire `CONSIGNES.md` : les décisions de Théo et l'ordre des étapes.
- **Au tour du Claude du fil « Construire les systèmes de combat »**, depuis le 25 décembre à 20 h (« On va reprendre ici la suite le combas a bien avancer avec l'autre claude »). Le dernier morceau : le grappin (demandé le 25 décembre à 22 h 56, validé le 26 à 0 h 20 par « push »), qui ne se martèle plus et propulse en un grand arc vers l'avant, avec le bond qu'il avait avant, bras jetés vers l'avant. On attend son avis sur la forme du territoire, et sur le territoire lui-même : ses pouvoirs y sont gratuits douze secondes, c'est peut-être trop fort.
- La grosse passe sur les animations de combat, mise en ligne partie par partie, comme Théo l'aime. Faits : les tentacules (« c'est top pour les coup de base »), les réactions des mannequins, la lame (« c'est vraiment cool »), les fins des tentacules (« vraiment top », la nouvelle référence), les coups de poing et de pied (« beaucoup mieux », « j'aime beaucoup les animations et le dynamisme »). Faits, à essayer par lui : tous les coups lourds, la course de base, et les retouches du corps à corps (« sur certain enchainement ca ralentit », les coups en l'air « a revoir »). La lame est finie : il a annulé sa deuxième passe, « c'est bien comme ca ».
- **Le deuxième perso est jouable** (26 décembre). On la choisit à l'accueil, avec P, ou dans le panneau ; le choix est gardé (`inkbox.perso`). **Elle a la base et ses déplacements par explosions** (propulsion, charge, vol court, super saut ; `src/persos/deuxieme/`, animations dans `sources-perso/deuxieme/animations_explosions.py`), et rien du premier : ni arme, ni corps à corps pour l'instant. Elle a donc le second saut (sans encre), le super saut, la glissade, la roulade, les murs et les barres ; elle ne plane pas, et ses jambes ne cassent pas.
  - Son modèle : `sources-perso/deuxieme/`, `src/persos/deuxieme/`. Ses étoffes et ses mèches sont dans `affichage/souplesse.ts` et `coudes.ts`. Théo : ne pas toucher à son modèle.
  - **Ses pouvoirs viendront de lui** (« ça va être nouveau avec des nouveaux pouvoirs »). Ne rien lui inventer, ne rien lui prêter : attendre qu'il les décide.
  - Sans dash ni fouet, elle ne traverse pas tout : les toits voisins, l'avenue et la cheminée ont été dessinés pour le premier. Les toits du quartier, eux, se montent en courant.
- **La suite, dans cet ordre**, une partie à la fois, chacune mise en ligne avec un court message :
  1. Ses avis sur ces trois dernières parties, s'il en donne.
  2. **Les coups de grâce** : faits le 25 décembre, à essayer par lui (détail dans la grosse passe).
  3. **L'esquive**, refaite le 25 décembre d'après la direction de `CONSIGNES.md` : fusionnée sur `main` à sa demande à 4 h 28, puis à nouveau à 12 h 23 avec l'encre de la parfaite refaite (détail ci-dessous).
  4. **Le contre** : codé le 25 décembre, montré en vidéo, fusionné sur `main` à 12 h 23, à essayer par lui (détail ci-dessous). Vérification d'ensemble faite.
  5. **La garde et les finishers** : demandés après son essai du contre, en ligne, à juger par lui (détail ci-dessous). Ensuite, attendre son avis, puis la liste « Ensuite » de `CONSIGNES.md`.
- **L'esquive refaite** (`esquive.ts` dans `simulation/combat/` et dans `affichage/`, `animations_esquive.py`) :
  - l'ordinaire : un pas glissé de 0,42 s, face à l'autre tout du long, et un seul trait blanc et violet. Vers l'autre, il plonge sous son bras et passe dans son dos (0,5 s). Celui qui allait frapper ne le suit plus : il frappe là où il était (`perdu`) ;
  - la parfaite, 0,8 s : un salto où il se suspend. Le coup de l'autre attend pour arriver toujours à 0,34 s (`TRAVERSE`), et passe à travers son corps d'encre. Cette encre est celle de sa course : Théo a refusé une encre violette à part (« la texture va pas dutout, on déjà des belles texture d'encre tu doit les reprendre »). Une seule recette, `nuanceurs/liquide.glsl`, pour la course et l'esquive ; `course-encre.ts` le recouvre, avec des gouttes plus fines et sans le ruban, pour que le salto se lise. Vers l'autre, il lui passe au travers. Le ralenti est dans `grace.ts` ;
  - la caméra se décale de côté pendant toute esquive (`ESQUIVE_DE_BIAIS`, `camera.ts`) ;
  - celui qu'il a trompé est visé avant tous les autres, tant qu'il est sonné.
- **Le contre** (`contre.ts`, `animations_contre.py`), sur sa propre touche depuis le 25 décembre à midi : L1 / LB, X ou clic molette, bouton Contre. **Essai demandé par Théo, à juger par lui.** Il craignait que le contre parte tout seul ou refuse de partir, et une mesure lui a donné raison : sur la touche d'attaque, 1 attaque sur 10 était contrée sans le vouloir, et 1 essai sur 4 seulement marchait. Maintenant : 0, et 19 sur 20.
  - Appui dans le jaune (`parfaite`, 0,32 s, plus 0,08 s d'avance permise) : il coupe tout, vise celui qui attaque, va au-devant s'il est loin, redescend s'il est à peine en l'air, dévie, puis une riposte part toute seule. Trop tôt ou sans personne, il se couvre (voir la garde). Il faut 0,45 s entre deux appuis (réglage « Contre : temps entre deux »).
  - Pourquoi L1 : comme Spider-Man 2, sa référence pour le feeling. L1 gardé avec un autre bouton reste libre, pour plus tard. Refusés : L2 (gardé pour viser des projectiles quand le dash partira), changer d'arme et contrer du même appui (« un petit peu bizarre »), garder L1 pour une des armes.
  - L'arme se change donc sur la croix, en haut, à la manette seulement. Sa crainte était de perdre la fluidité ; après essai : « le feeling sur L1 est pas mal, le changement d'arme sur la flèche du haut est pas dramatique ». La capuche passe à gauche de la croix, le rail en bas ou à droite.
  - **Un contre ne tue jamais** (25 décembre, 13 h 30, demandé par Théo : « on pourrait juste contrer en boucle »). Neuf ripostes courtes (`ripostes.ts`, `animations_ripostes.py`), trois par style : plusieurs autour, l'autre dans son dos, ou chacune son tour, jamais deux fois la même de suite. `releve: true` dans un `Effet` : il tombe sur le dos, reste sonné 1,3 s, se relève en 0,8 s, et n'attaque pas avant 0,9 s de plus.
- **Les finishers** (25 décembre, demandés par Théo : « des vrais mini-scènes avec la caméra qui se met à un emplacement ») :
  - **La barre** (`finisher.ts`, `interface/barre.ts`) : pleine après 24 coups (réglage « Finisher : coups pour remplir »). `RAPPORTE` dit ce que vaut chaque chose. Revenir au départ (R) la vide, tomber dans le vide non.
  - **La touche** : G, ou triangle et rond à moins de 0,13 s l'un de l'autre (`manette.ts`). Le premier bouton part tout de suite, comme d'habitude ; le second le transforme en finisher. Barre vide, chacun garde son rôle.
  - **La scène** (`SCENES`), refaite le 25 décembre à 15 h, demandée par Théo : « vraiment presque des mini cinématiques de combat ». C'est une cascade réglée à deux : une `Partition` (`partition.ts`) donne à chacun ses gestes, sa place, sa hauteur, son cap, sa bascule et son étirement, seconde par seconde, sur une seule horloge. `duo.ts` la joue, et les retient tous les deux devant un mur ou au bord du vide. `trajectoires.ts` calcule les traversées en étoile et les balancers. `combat.finisher.scene` empêche tout le reste (rien ne l'interrompt, rien ne le touche, personne n'attaque). Elle se joue avec l'arme qui a touché en dernier, pas celle en main : triangle sort déjà l'arme.
  - **Les neuf**, dans `scenes-poings.ts`, `scenes-lame.ts` et `scenes-tentacules.ts`, chacune son tour. Validées : Dragon (la rafale de poings, « très stylé »), Tempête et Éclair. En ligne, à juger par lui : Fléau, Écartèlement et Poigne (15 h 21), puis Comète, Traînée et Démesure (15 h 56). Ces trois dernières remplacent celles qu'il a refusées : l'empalement (« un peu lent, pas très explosif ») et deux scènes aux poings où il tournait sur lui-même en donnant des coups de pied (« on dirait qu'il fait l'hélicoptère »). Ce qu'il attend d'un finisher est dans `CONSIGNES.md`.
  - **Dans une `Partition`** : `dechire` coupe la victime à la taille, et ses jambes ont leur propre rôle ; `fonce` bouscule ceux qui sont sur son chemin. Une scène où il court demande de la place devant lui : `finisher.choisir` prend la suivante s'il n'y en a pas (`aLaPlace`). Dans la salle d'essai, Traînée et Démesure ont la place dans plus de 8 directions sur 10.
  - Un `Contact` prend l'éclat et le bruit de n'importe quel coup, et peut emporter les autres (`souffle`), ouvrir le sol (`fracas`), broyer (`broie`) ou l'envoyer comme un boulet, qui renverse ceux qu'il croise (`canon`). Un `Ralenti` suspend le temps ; avec `dessine`, l'image n'est plus que de l'encre sur du papier tant qu'il tient.
  - **Leurs gestes** sont dans `animations_finishers.py`, propres à chaque scène. Tout geste de la victime doit être dans `GESTES` (`affichage/mannequins.ts`), sinon elle ne le joue pas.
  - **L'encre géante**, à l'image : `formes/poing.ts` (le poing de la Traînée, au bout de son bras gauche), `formes/main-geante.ts` (la Poigne), `lame.geante` (la Démesure). Le sillon qui suit le poing et la lame au sol, et la vague de la Comète, sont dans `affichage/coups.ts` (`LABOURENT`, `jaillir`).
  - **Aucune pose à la fin** (Théo : « ça casse le rythme […] il faut pas d'interruption ») : au coup qui l'achève, `finisher.finir` rend la main, et la caméra revient derrière lui.
  - **La caméra** (`affichage/scenes.ts`) : un plan par coup, sans jamais couper. Elle choisit le côté libre tout au long de la scène, s'arrête aux murs, et efface les autres mannequins qui passeraient devant. `A_SA_GAUCHE` : les scènes qu'on lit bien mieux de sa gauche. L'ordre des plans suit celui de `SCENES`.
  - Ce qui marche à l'image : au ras du sol, de dos ou de trois quarts, on lit bien les deux corps ; un geste de haut en bas se voit de profil ; une encre géante se voit de profil ou d'un peu haut ; reculer et monter pendant l'arrêt sur image montre l'onde au sol.
- **La garde** (`garde.ts`, `animations_garde.py`, 25 décembre, 13 h), demandée par Théo : « L1 ne peut pas juste être le contre […] Si on appuie juste sur L1, il faudrait qu'on puisse se protéger ». La même touche : dans le jaune elle contre, sinon il se couvre, tant qu'elle est gardée (0,28 s au moins).
  - Un coup s'arrête dessus (`arreter`, événement « bloqué ») : un pas de recul, l'enchaînement continue. Pas encore de vie, donc rien d'autre à perdre. Tout en sort aussitôt : coup, esquive, dash, saut, fouet, rail, et un nouvel appui dans le jaune. La touche toujours gardée, il y revient. Garder la touche ne coupe jamais un enchaînement ; un nouvel appui, si, et seulement quand un coup arrive.
  - Trois gardes en boucle, trois chocs. Aux poings, ramassé derrière ses avant-bras. À la lame, elle barre son corps en travers. Aux tentacules, repliés debout devant son visage comme deux avant-bras de boxeur, le bout roulé en poing. La première version, bras ouverts et une spirale de chaque côté, a été refusée par Théo : « Ça ressemble pas du tout à une garde ».
- Version jouable en ligne : https://claude.ai/artifact/JGByc1Cfwig8cAeVQCtorT (privée, sur le compte actuel de Théo : c'est elle qu'on met à jour).
- GitHub Pages : https://7evenow.github.io/inkbox/ (dépôt passé en public par Théo le 24 décembre). `.github/workflows/pages.yml` construit et met en ligne à chaque arrivée sur `main` ; dans les réglages, Pages, Source doit être sur « GitHub Actions ».
- L'ancienne, publique : https://claude.ai/artifact/8HBKSYzGHQNc4HF94uutai. Elle est sur l'autre compte de Théo : seul le Claude de ce compte peut la mettre à jour (à jour avec les touches du combat).

## Lancer, tester, publier

- Node 22. `npm install`, puis `npm run dev`.
- `npm run verifier` : types, tests, build (environ 15 s). La même vérification tourne sur GitHub à chaque envoi. Vitest seul ne vérifie pas les types.
- Publier : `npm run build`, puis envoyer tout `dist/`. Chemins relatifs, aucun serveur nécessaire. Les modèles sont rangés dans le code (`?inline`), car un artifact peut refuser un fichier `.glb`.
- Sources des persos : `sources-perso/` (scripts Blender en Python, `combat/perso.blend` et `combat/perso.glb` : le premier au complet, avec les animations communes et celles des mannequins ; `deuxieme/` : le deuxième ; `dessins/` : les dessins de Théo). Les scripts de `parkour/`, `pouvoirs/` et `combat/` prennent les autres modules dans le dossier du dessus.
- Construire un perso marche sans Blender installé : `pip install bpy numpy scipy scikit-image pillow shapely trimesh`, puis `python combat/construire_avec_combat.py DOSSIER` (environ 2 min). Le 24 décembre, le résultat était identique au modèle validé, avec les animations « Rail », « Planer » et toutes celles du combat en plus.
- Du modèle au jeu : `npm run decouper-premier` pour le premier, qui porte aussi les mouvements communs et les mannequins ; `npm run alleger-perso -- modele.glb src/persos/<nom>/<nom>.glb` pour tous les autres.
- Pour contrôler l'image sans carte graphique : Playwright, `requestAnimationFrame` neutralisé, puis `window.inkbox.partie.avancer(1/60, demande)` et `.dessiner()`, et assembler les images en planche. Très utile pour juger un mouvement. Des scripts prêts, avec leur mode d'emploi, sont dans `/mnt/project-files/combat/outils-essai/` : filmer un finisher, une riposte ou une esquive, et ne reconstruire que quelques animations en 13 s.

## Qui est Théo, comment travailler avec lui

- Il écrit en français : répondre en français, court, tutoiement, sans jargon. Il joue sur PC Windows, clavier AZERTY, et à la manette.
- **Le feeling avant tout**, à la Jet Set Radio, jamais de coupure entre deux mouvements. Sa crainte : « l'impression que c'est rigide et clunky ». Dans le doute, laisser plus de liberté.
- « le but c'est d'avoir un bac à sable marrant à parcourir ».
- Une étape à la fois : une version jouable, puis attendre son avis. Un nouveau pouvoir seulement avec son feu vert. Il ne faut pas que les pouvoirs cassent l'intérêt du parkour.
- Une touche = une action évidente, pas de combinaison à apprendre.
- Très exigeant sur l'allure et les animations. Quand il critique un dessin : reformuler ce qu'il veut, montrer des images, et s'arrêter s'il dit qu'on ne se comprend pas.
- Il surveille ses jetons : publier dès que ça marche, relire ensuite.
- Code réécrit de zéro : l'ancienne ébauche (« Bac à encre ») sert de référence, on n'en copie pas le code.

## Où en est le jeu

| Étape | État |
| --- | --- |
| 1. Socle, 2. À pied, 3. Parkour | Validées, fusionnées |
| 4. Pouvoirs : dash, second saut | Validés, fusionnés (« ok bien mieux niveau feeling ») |
| 4. Fouet | Fusionné. Vol validé (« Ok c'est top de fou »). Le 25 décembre à 22 h 56, il a demandé qu'il ne se martèle plus et que la propulsion envoie vers l'avant ; premier essai trop à plat, puis un arc, avec le bond du 24 : validé le 26 à 0 h 20 |
| 4. Course d'encre | Fusionné. « au global c'est top ». Dernier réglage du rebond (plus épais, plus élastique) validé |
| 4. Rail d'encre | Deuxième version, fusionnée. Il a refusé l'allure de la première (« pas tres beau », « il ce crée bizarement devant les pieds ») : l'encre part maintenant de sa main. Il a répondu « Ok bien » |
| 4. Jambes d'encre après une chute de 9 m | Fusionné. Refaites avec l'encre de la course, il a répondu « pas mal » |
| 4. Planer | Fusionné. Corrigé deux fois sur le second saut, puis validé (« parfait ») |
| 5. Animations de combat | Fusionnées, montrées en vidéo : « c'est trop bien » |
| 5. Combat, première étape | Fusionné. « ok c'est une tres bonne base » |
| 5. Combat, deuxième étape : l'esquive | Fusionné. « ok bien », et il a demandé la suite |
| 5. Combat, troisième étape : plus de coups, des fins, une garde | Fusionné |
| 5. Contre, finishers, fouet en combat, quartier des combats | Fusionnés. « tout va bien sur les dernier ajout » |
| 5. Frapper depuis le parkour | Fusionné, à essayer par lui |
| 5. Le territoire d'encre et la forme qu'il y prend | Fusionnés à sa demande, avis attendu sur la frange refaite à 22 h 42 |
| 4. Manette refaite | Validée, fusionnée |

Abandonnés par Théo le 24 décembre : la flaque, le ralenti et les ailes (« ne vont pas etre intégré »). Ne plus les proposer. La liste des pouvoirs prévus était donc finie ; il a ensuite demandé de planer.

Pas encore faits : le style (figures, score), le graffiti et la ville. Il trouvait le style « trop tôt » avant les pouvoirs.

## Nouvelle direction : le combat (24 décembre)

Théo : « l'idée du jeux evolue de mon coté le coté jett set radio est moins ce que je veux je voudrai presque ajouter du combat », puis « comme le combat dans le jeux spiderman sur ps5 mélanger a infamous ».

Il a dit oui à la proposition, avec une exigence : « il faut penser correctement au animation on doit garder le meme niveau de qualité pour ne pas faire cheap », et « on ne lésine pas sur les animations meme si le fichier deviens un peu lourd ».

- Un combat toujours en mouvement, qui ne casse pas le rythme du parkour.
- **Validé : les animations** (« c'est trop bien », sur une vidéo). Dix-sept animations dans `sources-perso/combat/animations_combat.py` : la garde, trois coups au sol (direct, crochet, coup de pied retourné), l'uppercut, trois coups en l'air (direct, pied, marteau), celles de l'adversaire (encaisse, soulevé, emporté, écrasé), puis, pour l'esquive et pas encore vues par lui, l'attaque, le vertige et trois esquives. `IMPACT` y dit quand chaque coup touche. La pose de fin d'un coup est le début du suivant.
- **Validé : la première étape jouable** (« ok c'est une tres bonne base »). Trois mannequins d'encre à gauche du départ, qui se reforment. Un appui le jette sur le plus proche (8 m), ou sur celui vers lequel il pousse ; trois coups s'enchaînent, le dernier l'envoie au loin. Touche gardée 0,2 s : il l'envoie en l'air et monte avec lui, puis trois autres coups, le dernier l'écrase au sol. Le fouet sur un mannequin le ramène devant lui (16 m). Un saut ou un dash coupe un coup qui a touché, et toucher rend le second saut. Tout se règle dans « Combat ».
- **Fait : l'esquive** (24 décembre, « ok bien »). Une fois frappés, les mannequins se défendent, un à la fois, puis se calment après 9 s sans coup. 0,75 s avant leur coup, des traits vibrent autour de la tête du perso, plus longs du côté du danger, et l'encre de l'attaquant rougit ; les traits passent au jaune à 0,32 s. Près d'un adversaire en colère, Ctrl / B esquive au lieu de glisser : en arrière sans direction, une roue sur le côté, ou dans son dos en poussant vers lui (refaite le 25 décembre, voir plus haut). Dans le jaune, l'esquive est parfaite : l'attaquant reste sonné 1,8 s, et le coup suivant le vise et l'envoie tout de suite au loin. Esquive, dash et course d'encre ne se font pas toucher. Touché, le perso recule et perd son enchaînement : il n'y a pas encore de vie.
- **Fait, à essayer par lui : un combat au sol plus riche** (24 décembre). Claude trouvait trois coups au sol trop peu, Théo a dit « ok va pour ca », puis, après la vidéo des animations : « le coup de pied vers le bas est chelou mais un salto coup de pied marteau ca pourrai rendre mieux », et de tout intégrer sans refaire de vidéo. Les touches n'ont pas changé, c'est la situation qui choisit (`enchainement.ts`) :
  - trois coups, puis une fin au quatrième appui. Quatre suites tournent (direct, crochet, revers, genou, coup de pied droit) ; genou sauté si l'autre est à plus de 4,2 m, coude s'il est dans son dos ;
  - les fins, dans cet ordre : balayage si un autre est à moins de 1,9 m, poussée si un mur est à moins de 4,2 m derrière, lasso (`lasso.ts`) si un autre est entre 2,6 et 10 m avec la place de tourner (jamais deux fois de suite), sinon tour à tour salto marteau, coup de pied retourné, appui puis salto arrière ;
  - les mannequins en colère se couvrent une fois sur quatre (« Ils se couvrent » dans « Combat »). Le coup gardé ouvre leur garde, et le coup suivant finit. Au bout de trois coups parés, ils ripostent : une esquive parfaite marche donc aussi ;
  - projetés contre un mur, ils s'y écrasent et glissent jusqu'au sol. Lancés au fouet, ils renversent les autres.
  - Animations : `sources-perso/combat/animations_coups.py`. « Salto » est déjà le nom de la figure du second saut : le coup s'appelle « Salto marteau ».
- **Fait, jouable, à essayer par lui : ses deux formes** (24 décembre). Aux tirs d'encre, il a préféré « un truc a la prototype » : « modifier des partie de sont corp pour gagner des abilite ou maniere de ce battre », avec « un bras lame comme ca, des tentacules pour la distance pour commencer » (deux images : le bras lame du jeu Prototype, et des bras en faisceaux de fibres qui fouettent, piquent et attrapent).
  - Les règles (refaites avec les touches du combat) : clic droit ou Y frappe avec l'arme, A, la molette ou LB en change. Plus de prix ni de jauge : l'arme jaillit avec son coup, rentre au premier coup rapide ou au bout de 6 s. Un seul compte pour l'enchaînement, toutes touches confondues.
  - **Coup lourd** : touche gardée 0,32 s une fois le premier coup porté. `charge` dans `coups.ts` dit quelle animation il joue tant qu'il le retient, et ce que le coup devient à fond.
  - Les mêmes touches pour frapper. **Lame** : taille, revers, vrille, puis fendoir ; les trois premiers fauchent tous ceux qui sont devant ; à plus de 4,2 m, la ruée remplace la taille ; un autre à moins de 3,4 m de lui (`GRAND_TOUR`), la moisson remplace le fendoir. **Tentacules** : fouet large, pique, ciseaux, ou la pique d'abord si l'autre est à plus de 4,4 m (portée 7 m, sans avancer) ; pour finir, il l'attrape, le soulève par-dessus lui et l'écrase, et l'onde emporte les voisins ; un autre tout près, la toupie. En l'air, chaque arme a ses trois coups. Uppercut et esquive sont ceux du corps normal. Le lasso ne se joue pas dans une forme.
  - En parkour, ses jambes ne changent pas : seuls ses bras prennent la pose (« Lame en course », « Tentacules en course »). Dès que ses mains servent (barre, mur, fouet, dash, encre), la forme rentre dans la manche, puis ressort.
  - Son avis sur l'allure. Lame validée (« Ok la ça me plaît plus »), après « la lame est pas dans le bon sens », « l'épaule ce retourne », « Je trouve la lame trop grossière ». Tentacules acceptées pour l'instant : « On va dire d'accord pour l'instant vue que le système de combat va être aprofondie plus tard le visuel me plaît », après « asser mauvais » puis « trop long ou articuler bizarrement ça fais pas naturel ». Vidéos : `/mnt/project-files/combat/bras-lame-v4.mp4` et `tentacules-v4.mp4`.
  - Les leçons. Lame : le tranchant passe toujours en premier (`lame.axe` donne l'axe du coup), le bras part sur le côté à la transformation, et l'éclaboussure reste petite pour ne pas cacher l'épaule. Tentacules : trop de fibres fines font une queue de cheval ; un mouvement qui sort seul d'une formule fait pauvre, il faut dessiner l'élan, le contact à l'instant `IMPACT` et la retombée ; une pirouette les enroule autour de lui. Une pieuvre allonge le bras par un pli qui court de la base au bout ([étude](https://pubmed.ncbi.nlm.nih.gov/8929436/)) ; pour Hank, dans Le Monde de Dory, la courbe du corps continue dans le bras sans cassure ([SIGGRAPH](https://history.siggraph.org/wp-content/uploads/2022/09/2016-Talks-Talbot_Designing-an-Interaction-with-an-Octopus.pdf)). Donc 1,16 m au repos, ni coude ni poignet, un bras frappe et l'autre l'équilibre.
- **Fait, à essayer par lui : des gestes propres aux armes** (25 décembre, 0 h). « On va avoir besoins de plus d'animation pour les armes parceque la on dirait les animation a la main mais avec les armes ». Onze gestes, revus depuis (voir la grosse passe).
  - Les leçons. Tout le corps suit la lame : il tourne avec elle, saute avec elle, tombe avec elle. Pour qu'un bras pointe vraiment devant quand le torse est tourné de côté, il faut l'écarter, pas le lever : calculer où pointe l'avant-bras (`Corps.poser`, puis `monde`) évite de tâtonner. La lame pique un peu plus bas que l'avant-bras. Aux tentacules, il s'écarte de sa cible en l'air (`pres`), sinon tout se confond en noir.
  - Le moins réussi : « Air fouet » se lit plus comme une pique que comme un fouet, parce que le muscle ne sait balayer que de côté.
- **En cours : la grosse passe sur les animations** (25 décembre, 0 h 32). « Le rythme du fouet n'est pas bon trop lour et l'ensemble manque d'animation », « rendre le tout plus coherent spectaculaire ». Ce qui a changé :
  - **Chaque coup part d'où finit celui d'avant.** `Frappe.lie` : le geste commence déjà armé (`DEJA_ARME`). `elan.ts` : quand on coupe une animation, chaque os garde sa vitesse et rejoint la suivante sans marche arrière. Un coup qui finit tourné à gauche s'enchaîne avec un coup qui tourne à droite.
  - **Le premier coup touche en 0,17 s** avec chaque arme. Au-delà de 0,25 s, il le trouve lourd.
  - **Des rafales** : `encore` dans un coup donne d'autres touches, avec leur propre effet (Mitraille, Lame hachure).
  - **Les mannequins** : `animations_reactions.py`. `Reaction` dit où le coup le prend (côté, visage, ventre, tour, dessus, secousse, fort), `Vol` comment il tourne en l'air. Lancé vite, il roule. Trois attaques, chacune son tour.
  - **Lame eclair** : `distance` négative, il traverse. L'autre passe dans l'état « tranché », et s'ouvre seul après 0,52 s : le joueur a repris la main bien avant.
  - **Les fins des tentacules** (`FINS_AUX_TENTACULES`) : la prise ne sert plus qu'à la touche gardée. `accroche` dans un coup : il ne va pas à sa cible, il l'amène à lui (Harpon). `PLANTES` (`metamorphose.ts`) : où chaque bras se plante dans le sol. Les pieux qui en ressortent sont dans `pieux.ts`.
  - **Les poings et les pieds** (`animations_poings.py`, quinze gestes) : aucun ne revient en garde. `A_GAUCHE` et `A_DROITE` sont les deux positions de passage : après un coup du droit, le gauche est déjà armé, et l'inverse. Tout le corps avance dans le coup, le bras se déplie au dernier instant. `ampleur.ts` : le poing ou le pied grossit juste avant de toucher, et reste gros pendant l'arrêt. Le trait qui le suit est clair (`uClair` dans `ruban.glsl`), car noir sur noir on ne voyait rien.
  - **Le rythme au corps à corps** : à peine plus d'un quart de seconde d'un coup au suivant, au sol comme en l'air, et une demi-seconde au plus pour une fin. Un coup enchaîné commence déjà armé : `mesurer` (`coup.ts`) compte cet élan comme du temps gagné, sinon il était montré au ralenti, et c'est ce que Théo sentait. À mains nues seulement : les armes gardent leur rythme, qu'il a validé. `rythme`, dans `tests/combattre.ts`, le surveille.
  - **En l'air, à mains nues** (`animations_air.py`, sept gestes). Une fois les poings : droit devant, revers en tournant, la jambe au ciel, puis le marteau. Une fois les pieds : couché derrière son talon, l'hélice (trois touches), puis le talon qui l'écrase. Chaque coup renvoie l'autre un peu plus loin et le corps a une seule ligne, sinon les deux corps noirs font un paquet : c'est ce qui a fait jeter un coup de genou. `envole` : de combien il monte avec sa cible. « Air cambre » et « Air plie » : comment l'autre encaisse là-haut.
  - **La caméra se met de côté pendant un duel en l'air** (`passerDeCote`, `camera.ts`), avec les armes aussi : de dos, il cachait tout. Les commandes ne tournent pas. Contre un mur, elle glisse le long et reste plus près de son dos.
  - **Les coups de grâce** (`affichage/grace.ts`). La simulation signale « coup de grâce » quand un coup en achève un (`achever`, `combat.ts`), et dit si plus personne ne tient debout. À l'image, pareil pour les poings et les deux armes : un éclair en noir et blanc de deux dessins (`nuanceurs/eclair.glsl` : du papier, des traits qui partent du choc, eux en encre pleine), la caméra qui se rapproche et s'écarte de côté, et un ralenti d'un quart de seconde après l'arrêt du choc. Le dernier debout a droit à un peu plus. Un geste du joueur rend aussitôt au jeu sa vitesse, et il n'y a jamais deux éclairs en moins de 0,9 s. Trois réglages dans « Combat » (ralenti, caméra, éclair) ; pas d'éclair si le système demande moins d'animations. Le ralenti ne touche que le temps donné au jeu dans `partie.ts` : la simulation et ses tests n'en savent rien.
  - **La charge ne tremble plus.** Le corps vibrait exprès : Théo l'a trouvé « trop bizzare ». Ne jamais le remettre.
  - **Les coups lourds de la lame** (`animations_lourds.py`) : guillotine, croissant, geyser, chacun son tour (`prochainLourd` dans `enchainement.ts`), parmi ceux qui conviennent (`convient` : assez loin, quelqu'un à attraper, du monde autour). Chaque charge est une animation à part, de la durée où il peut retenir son coup (`RETENU`), et finit dans la pose d'où part le coup. `retenir` et `lacher` (`coup.ts`) : il campe, change de cible s'il veut, et même lâché tout de suite il se ramasse d'abord (`RAMASSE`), sinon le coup sort de nulle part.
  - **Les coups lourds des tentacules** (`animations_lourds_tentacules.py`). Tous les coups lourds sont dans `coups-lourds.ts`.
    - La paume : `formes/main-geante.ts` dessine la main, tressée des mêmes fibres que les tentacules ; `formes/paume.ts` la porte, l'abat, et dit où ses bras la tiennent. `zone.surElle` : elle écrase autour de celui qu'elle touche, pas autour du perso.
    - La fronde : `charge.recule`, il recule en chargeant s'il a du sol derrière lui. `loin` : jusqu'où elle va le chercher.
    - Celui qu'il attrape : c'est un mouvement à part, `ecrasement.ts`. Touche gardée, `battre` le fait passer par-dessus lui et le frappe au sol tous les `BAT` de charge ; `ouEstIl` donne sa place autour du perso.
    - Le cyclone : `encore` avec une zone, il reprend en l'air ceux qu'il a soulevés. Le vent est dans `formes/tourbillon.ts`.
    - La caméra recule et lève les yeux pour ces grands coups (`GRANDS_COUPS`, `camera.ts`).
  - **Ce qui part devant lui** : `simulation/combat/ondes.ts` (une `onde` dans un coup, l'attitude des touchés est son `effet`). À l'image, `formes/ondes.ts` : `croissant.ts`, et `geyser.ts`, qui sert aussi à fendre le sol. `tranchants.ts` dessine toutes les lames qui ne sont pas à son bras. `aspire.ts` : l'encre qui monte vers son arme, ou qui rampe depuis la lame plantée. `lame.grande` : elle grandit au-delà du poignet.
  - **La coupure** : `balafres.ts`, un trait clair sur celui que la lame touche, orienté par coup (`ANGLES`).
  - Les scripts : `animations_formes.py` (gardes et métamorphoses), `animations_lame.py`, `animations_tentacules.py`, `animations_reactions.py`, `animations_poings.py`, `animations_air.py`, `animations_lourds.py`, `animations_lourds_tentacules.py`. `IMPACT`, dans chacun, dit quand ça touche. Les durées sont dans `coups.ts`, `coups-formes.ts` et `coups-lourds.ts`.
- **Fait, à essayer par lui : le fouet dans les combats** (25 décembre, 16 h). « Ça a tendance à piller le décor, et on n'arrive pas vraiment à choper les ennemis ». Sa règle : « si on appuie un coup dessus, on va vers eux pour mettre un coup, et si on reste appuyé, on les attire vers nous ».
  - Les causes : il fallait les viser à 14° près ; en plein coup, la touche expirait sans rien faire ; ceux par terre ou tout près étaient ignorés, donc le décor prenait la place.
  - Le choix de la cible (`attraper.ts`) : d'abord là où il pousse le manche, puis là où il regarde, à 63° près en combat ou à moins de 7 m. À plus de 29° au-dessus d'eux, il veut un bord. `garderLeFouet` garde la demande jusqu'à ce que le coup en cours ait porté.
  - Un appui : `coups-au-fouet.ts` et `animations_fouet.py`. C'est un coup comme les autres, passé par `combat.riposte`. `vite` : sa vitesse au bout de l'encre, sans ralentir en arrivant. La corde reste accrochée jusqu'au choc (`combat.prise`).
  - Touche gardée 0,18 s (`attirer`, dans « Combat ») : il l'attire. Par terre, il est toujours attiré.
  - **Le poids** (demandé après son premier essai : « il y a pas d'impression de tirer le mec », puis « pas forcément besoin d'y résister », « un peu comme avec le grappin »). Il va chercher l'encre des deux mains, s'assied en arrière, et donne un coup de reins (0,17 s après) ; l'autre s'ébranle à peine, puis vient de plus en plus vite. « Fouet attire », « Fouet attire en l'air » et « Ramene » partagent leur place (`fouet.fait`) : ne jamais jouer là « Tendre », qui tire avant que l'autre parte (« il fait comme si ça tendait la corde, sauf que l'ennemi est déjà en train de venir »). En l'air, il s'étire puis se replie, et `PORTE` le garde un instant à la hauteur de l'autre. Événement « attiré » : son, poussière, secousse. Pas de lutte : il n'en veut pas forcément.
- **Fait, à essayer par lui : le quartier des combats** (25 décembre). « Comme un mini quartier pour tester le combat », « des packs d'ennemis à des endroits, des ennemis sur des toits », « est-ce que c'est agréable de se déplacer entre les combats ».
  - `src/ville/quartier.ts` : `GROUPES` (où, combien, sur quelle largeur) et les sept toits (`PATES`). On y entre par la gauche de la fresque. R y ramène à son entrée (`ville.departs`).
  - Un mannequin a un `groupe`. Battu, le groupe ne se reforme que si le perso est à plus de 26 m (`PARTI`, `combat.ts`). Le « dernier » coup de grâce se compte par groupe. Loin de lui, un groupe au repos ne calcule rien. Les trois du départ, sans groupe, reviennent toujours après 2,5 s.
  - Fluidité : hors de l'image, un mannequin ne se dessine pas (`perso.etendue`) ; à plus de 16 m, il a un corps allégé (`perso.legers`, calculé au chargement).
  - Ils ne marchent toujours pas vers lui : ils se tournent, et attaquent s'il est à moins de 6 m. Les faire approcher et l'encercler est la suite logique, à lui proposer.
- **Fait, à essayer par lui : frapper depuis le parkour** (choisi par lui le 25 décembre à 20 h 04 : « on peux faire C et B », C étant ceci, B les coups spéciaux, devenus l'encre au sol). Aucune touche en plus : le mouvement d'où il vient choisit le coup.
  - Les coups : `coups-elances.ts` et `animations_elans.py`. Le choix et le plongeon : `elan.ts`.
  - En chute, à plus de 2,4 m du sol (`plonge`) : il s'arme 0,15 s, puis fond à 32 m/s sur celui d'en dessous. Le geste attend à .23 tant qu'il tombe. Une version par arme. Sans personne, il frappe quand même le sol. À plus de 7 m, ils ne se relèvent pas (choix de Claude).
  - Depuis un mur (14 m), en glissade (7 m), en course d'encre (12 m) : seulement au coup rapide, et s'il y a quelqu'un. Sinon, comme avant.
  - Corrigé au passage : depuis le quartier, il pouvait se hisser sur la fresque à travers la limite invisible (`chercherRebord`).
- **Fait, à essayer par lui : l'encre au sol** (choisi par lui le 25 décembre à 21 h 08 parmi trois idées). Elle remplace les coups spéciaux « Traverser le groupe », retirés (commit `8e0f1cc`) : « on dirait juste d'autres finish », « je pensais à des nouvelles manières d'exploiter les pouvoirs ». Donc : quelque chose qui change le combat, pas une belle attaque de plus. La garde et une touche de frappe, à 0,1 s près dans un sens ou dans l'autre (`demanderSpecial`, `combat.ts`).
  - `flaque.ts` : la flaque, ce qui en sort (`jets`), le plongeon (`plonger`, `filerDessous`), et toutes ses valeurs en haut du fichier. `bords` garde jusqu'où elle coule dans 72 directions : ni mur, ni marche, ni vide. Une seule à la fois. `aPortee` : celui qu'un pouvoir prendrait là, tout de suite, celui du double cercle.
  - `mannequin.ts` : `englue`, ses pieds sont dedans, il ne s'élance plus ; `retenu`, il s'est envolé de là, et un coup le pousse à peine.
  - Dessin : `affichage/flaque.ts` (la flaque, ses cercles, ses ronds, et de combien elle l'avale), `formes/couronne.ts` (le rouleau qui se dresse à l'ouverture), `formes/jaillissement.ts` (la lame, les tentacules, les fils aux pieds de ceux qui s'envolent). Le ralenti et l'éclair de l'ouverture sont dans `grace.ts`. Texture : Théo n'a pas voulu de la première, violette cernée de noir, et la deuxième, l'encre de sa course (`liquide.glsl`) partout, était « un peu mieux », mais « ça en fait beaucoup ». Elle est maintenant presque noire au milieu, et les coups de pinceau vont vers le bord (`flaque.frag.glsl`). Noir sur noir, ce sont les cercles qui montrent où est chacun.
  - Sa forme dans le territoire : un modèle à part, sculpté dans `sources-perso/territoire.py` (forme `territoire`, à côté de `humain` et `ombre` ; les pièces notées `ailleurs` sont celles qu'elle remplace). La première version, faite dans le code avec des tubes, a été refusée. Rien ne change dans la simulation.
    - Quand il change : `affichage/possession.ts`. L'encre le couvre, puis retombe ; dans ses mèches elle monte et repart par la pointe (`perso.frag.glsl`).
    - La crinière : `Meches`, dans `territoire.py`. Chaque mèche garde dans ses coordonnées de texture où on en est de la racine à la pointe, et son numéro : l'encre de la pointe est peinte avec, et son trait s'effile vers la racine (`perso-encre.frag.glsl` : familles 211 à 235, une pièce par mèche ; `avance` dans `composition.frag.glsl`). Les mèches se couchent sur ce qu'il y a dessous (`coucher`, et `colle` pour dire jusqu'où) : celles de devant sur le crâne et le front, celles du dessus sur celles de devant. À distance du front, elles faisaient une visière, et Théo a trouvé qu'elles flottaient ; plantées dans les autres, elles laissaient une couture en escalier.
    - Son mouvement : `affichage/criniere.ts`, des os `crin_…` que les animations ne tiennent pas, tirés par des ressorts. Ses valeurs sont en haut du fichier.
    - À éviter : une capuche pointue (un lutin), deux pointes dressées (des oreilles), les mèches qui partent toutes du sommet (une citrouille).
    - Sur l'encre noire, son contour devient violet clair (`CONTOUR`, `composition.frag.glsl`) : en noir, on ne voyait plus ses jambes.
  - Gestes : `animations_flaque.py`, quatre.
  - Choix de Claude : douze secondes ; dedans, les pouvoirs ne coûtent rien ; il doit y être pour s'en servir ; rien en l'air ni sur les murs. Ils se relèvent, comme après un contre. Sans défense, ce qui sort de la flaque les achève.
  - Corrigé au passage : tombé juste sous un bord, il traversait le sol pour rejoindre celui d'en haut (`foncer`, `coup.ts`).
- **Manette de PS5 ignorée** (signalé le 25 décembre à 20 h 49 : « ma manette de ps5 ne marche plus »). La cause chez lui n'est pas confirmée. Deux cas trouvés avec de fausses manettes, corrigés dans `branchee.ts` : une autre manette, que personne ne touche (Steam, DS4Windows), passait devant la sienne ; et certains navigateurs donnent celle de PS5 dans son ordre à elle. L'accueil dit maintenant s'il la voit, et pourquoi sinon.
- **Ensuite** : il veut approfondir le système de combat plus tard. Pistes : poings massue (casser une garde, écrasement depuis le haut), traverser l'ennemi en dash à la lame, vrais ennemis.
- Touches : frapper sur le clic gauche et X / carré ; le rail sur F et LT seulement, le dash sur le clic droit, K et LB seulement.
- La glisse sur le décor et le score sont mis de côté.

## Commandes

| Action | Clavier et souris | Manette |
| --- | --- | --- |
| Sauter, second saut ; gardé en l'air : planer ; gardé à l'arrêt : super saut | Espace | A / croix |
| Glisser, lâcher prise ; en combat : esquiver | Ctrl ou C | B / rond |
| Course d'encre (garder) | Maj | RT / R2 |
| Coups rapides ; gardé : envoyer en l'air | Clic gauche ou J | X / carré |
| Rail d'encre (garder) | V | Croix, bas ou droite |
| Fouet (gardé au sol : tend plus fort). En combat, un appui : il file vers l'autre et le frappe ; gardé : il l'attire | E | RB / R1 |
| Attaque de l'arme ; gardé : coup lourd | Clic droit ou L | Y / triangle |
| Se protéger (garder) ; dans le jaune : contrer | X ou clic molette | LB / L1 |
| Changer d'arme : lame ou tentacules | A ou molette | Croix haut |
| Dash, là où regarde le joueur | F ou K | LT / L2 |
| Capuche | H | Croix gauche |
| Réglages, retour au départ | Tab, R | Start, Select |

- La roulade est automatique, selon la hauteur et le temps en l'air.
- Tombé de très haut, « casse ses jambes en encre puis elle ce reconstruise ce qui le ralenti un peu » (24 décembre, après son « Ok bien » sur le rail). Choix de Claude, à faire valider : à partir de 9 m, 0,9 s à 4 m/s, évitable par un second saut ou un dash avant le sol, ou en course d'encre. Trois réglages dans « Trop haute chute ». Sur le parcours, seul le retour du plus haut toit la déclenche.
- Sa réponse à la première version, une flaque dessinée comme le décor : « pas mal mais pourquoi ca ne ressemble pas a l'encre de la course ? ». Toute l'encre du jeu doit avoir la même allure : celle de sa course.
- Ctrl + W ferme l'onglet et ne peut pas être bloqué : Théo le sait.

## Ses décisions

**Déplacement**
- De Z à S, le perso freine puis repart ; il ne fait pas de boucle.
- Pas de saut long depuis la glissade (« pas intuitif »).
- Second saut gardé, après hésitation.
- Le dash suit le regard, pour la verticalité.

**Fouet**
- Référence : Spider-Man sur PlayStation. Il s'accroche « a tout ce qui a un bord », gratuit « pour l'instant ».
- Un élastique : le bras tire, puis il part et le fouet se décroche. On ne vole pas en ligne droite vers le point.
- Espace au bon moment propulse du bord. On peut appuyer 0,4 s avant de toucher, ou 0,2 s après.
- En l'air, jamais les bras grands ouverts : « ça fait ridicule » (25 décembre, sur la propulsion). De dos, la caméra les montre en croix. Ils ne s'ouvrent qu'en passant.
- La pose de la propulsion est celle du 24 décembre, qu'il a redemandée le 26 après en avoir essayé trois autres : les bras jetés vers l'avant, puis il s'ouvre. Seule la fin a changé : les bras reviennent près du corps.
- La propulsion est un grand arc vers l'avant, comme quand Spider-Man s'élance d'un perchoir (25 décembre). À 38° au départ, « ça envoie presque vers le haut que vers l'avant » ; à 9°, « c'est trop vers l'avant ». Elle est à 23°. Il veut « une sensation de propulsion ».
- Il ne se martèle pas pour se déplacer (25 décembre) : il se reforme en 0,5 s après chaque vol (« genre 0,5 s » ; 1,5 s était trop long). Il peut donc repartir en plein arc. Sur un adversaire, jamais d'attente.

**Course d'encre**
- Référence : Infamous Second Son (fumée, néon). Au sol et sur les murs, même à la verticale. En haut d'un toit, il garde son élan et s'envole, sans se poser.
- Il **devient** la masse d'encre : un liquide épais et élastique qui rebondit, à peine reconnaissable, avec juste ses yeux. On le voit fondre, puis reprendre corps.
- En l'air ou accroché : presque sa forme normale (la version transformée), avec beaucoup d'encre autour.
- Image de référence : `references/course-encre-pinceau.png`.

**Planer (validé)**
- Sa demande du 24 décembre : « en l'air si on reste appuyer sur la touche de saut on plane grace a des jets d'encre depuis les mains qui color les mains et la manches un peu comme dans ma ref ». Image : `references/planer-jets.jpg` (couché en avant, bras en arrière, colonnes d'eau courbes avec des filets enroulés autour).
- Corrigé deux fois à sa demande : planer ne dépense jamais le second saut, et les jets reviennent en même temps que lui. Tout passe par `rendreLesSauts` dans `jeu.ts` : ne jamais rendre l'un sans l'autre.
- Appui en l'air : tant que la touche est enfoncée, il attend 0,14 s (`tolAvant`) pour savoir. Lâchée avant, second saut ; gardée, il plane. Le second saut part donc au relâchement, et monte toujours en entier.
- Choix de Claude : gratuit, 1,6 s. Les jets partent juste après le sommet (2,6 m/s de chute, réglable) et à plus de 1,3 m du sol. Lâcher Espace au sommet donne le saut normal. Dans les tests, les robots lâchent au sommet.
- À savoir : en planant, on quitte la terrasse sans dash. Les tests des toits vérifient le dash sans planer.

**Rail d'encre (à faire valider)**
- Demandé par Théo : il tend la main, l'encre en part, sa main et le bas de sa manche deviennent noirs « comme si ca grimpait sur la manche », pas toute la manche. L'encre de sa main doit être « subtile » et « stylée », jamais grossière.
- Essais écartés : un gros tube, des filets qui filent droit devant (son corps les cache), une boucle trop large (de dos, on dirait une raquette). Gardé : quatre filets fins qui tombent en arc du côté de sa main et reviennent sous lui.
- On garde la touche : le rail se dessine là où regarde le joueur, et il glisse dessus de profil. Une goutte pour 28 m, pour laisser sa place au parkour.
- LT servait aussi à glisser : il est passé au rail, la glissade reste sur B.
- Un rail quitté fond : on ne peut pas remonter dessus.

**Perso (validé, ne pas toucher à son allure)**
- Un seul perso. La version noire est sa forme transformée. La capuche se met et s'enlève.
- En course murale normale, ne pas pencher le haut du corps vers le mur. Des bras souples.

**Salle d'essai**
- Il l'aime comme elle est, les toits aussi. Des sections séparées et propres, pas une ville. L'avenue reste, même sans le balancier.
- Corail = ce qui s'attrape. Violet = ce qui se traverse avec le dash.

## Déjà refusé, ne pas refaire

- Le balancier (la « mèche »), retiré.
- Les propulsions avec les mains : toujours avec les pieds. Seule exception, demandée par lui : planer.
- Pour la course d'encre : le corps noir veiné avec des fils et des traits, la flaque de l'ancien jeu, un perso net devant une vague, une vague raide et droite.
- Le fouet sur les gâchettes arrière de la manette.
- Des toits plus hauts ou refaits, pour l'instant.

## Comment le code est fait

- Three.js, TypeScript, Vite, versions figées. Noms et commentaires en français, petits fichiers.
- Tout va dans un sens : commandes, puis `src/simulation/` (120 pas par seconde, sans écran), puis `src/affichage/` et `src/son/`. `src/partie.ts` relie le tout.
- Un mouvement = un fichier ; leur ordre de priorité est dans `src/simulation/mouvements/table.ts`.
- Toutes les valeurs réglables sont dans `src/reglages.ts` et dans le panneau du jeu. Si Théo colle une liste copiée du panneau, en faire les valeurs de départ.
- Des robots jouent sans écran dans `tests/`.
- Fouet : `fouet.ts` (il tend), `catapulte.ts` (le vol jusqu'au bord : `courbe` choisit de quoi y passer presque à plat ; et `propulsion`, 0,1 s ramassé sur le bord), `fusee.ts` (l'arc : 30 m/s ramenés vers 18, 12,5 m/s vers le haut, moitié moins de poids en montant ; toutes les prises du parkour passent avant lui). L'attente est `jeu.depuisFouet`, remise à zéro tant que le fouet l'emporte. À l'image : `propulsion.ts` (l'encre qui gicle, les traits de vitesse autour de son chemin), `camera.ts` (`CLAQUE`, `DISTANCEE`, `PLUS_PRES` : le champ s'ouvre, il la distance, puis elle vient tout près), « Propulsion » dans `animations_pouvoirs.py`, et `interface/visee.ts` (le losange qui se remplit). Les traits ne partent pas de ses pieds : vus de dos, ils faisaient des échasses.
- Rail d'encre : `src/simulation/pouvoirs/rail.ts` (la glisse) et, à l'image, `rail.ts` (chef d'orchestre), `ruban.ts` (le trait de pinceau, dessiné par `nuanceurs/ruban.glsl`, partagé avec les jets), `filets-main.ts` (l'encre qui quitte ses doigts). Ce qui se dessine devant lui est deviné à partir de son virage du moment : il répond donc tout de suite.
- Jambes brisées : `src/simulation/mouvements/jambes.ts` (quand, et combien de temps), `src/affichage/jambes.ts` (la flaque, l'encre qui remonte) et `eclat.ts` (la gerbe du choc). Rien n'est découpé dans le modèle : il s'enfonce dans le sol, `uSol` cache ce qui passe dessous, `uJambes` noircit ses jambes.
- Combat : `src/simulation/combat/`. `coups.ts` (la liste des coups : durée, moment où ça touche, distance, effet), `combat.ts` (qui il vise, ceux qui se bousculent), `enchainement.ts` (quel coup vient ensuite), `coup.ts`, `lasso.ts` et `attraper.ts` (trois mouvements comme les autres), `mannequin.ts` (l'adversaire : encaisse, se couvre, attaque, vole, éclate, se reforme), `menace.ts` (qui attaque, et quand), `esquive.ts` et `encaisser.ts` (deux autres mouvements ; `intouchable` dans le contrat dit qu'aucun coup ne porte). À l'image : `coups.ts` (trait de pinceau, éclair, gerbe), `mannequins.ts`, `src/affichage/alertes.ts` (l'aura de celui qui va frapper, commune à tous les persos). Un mannequin est `perso.dedoubler()` : même modèle, son propre squelette et ses propres valeurs de fondu ; `rendu.habiter` le dessine. La vue donne tout ce que l'image montre (`vue.frappe`, `vue.mannequins`, `vue.prise`).
- Marcher et courir : `marche()` et `course()` dans `animations.py`. Le pied gauche se pose à 0, le droit à 0,5, et la vitesse donnée à `ajout` est celle où le pied posé ne glisse pas. Elle doit rester proche de celle de `ALLURES`, dans `gestes.ts` : avant le 25 décembre, le pied posé patinait de 3 m/s à la vitesse de croisière, et c'est ce qui faisait raide. Le pied se pose sous lui, pas devant, et chaque foulée finit en vol. En courant avec une arme, `epaules.ts` retire à ses bras l'essentiel du roulis de ses épaules : sinon la lame balaie tout.
- Un coup ajouté : son animation dans `animations_combat.py`, `animations_coups.py`, `animations_poings.py` ou `animations_air.py`, ou, pour une arme, `animations_lame.py` ou `animations_tentacules.py`, sa ligne dans `coups.ts` ou `coups-formes.ts` de la simulation, son geste dans `formes/gestes.ts` pour les tentacules, son axe dans `AXES` de `metamorphose.ts` pour la lame, et son dessin dans `DESSINS` de `affichage/coups.ts`.
- Les formes, côté règles : `formes.ts` (laquelle est choisie, laquelle est sortie), `coups-formes.ts` (leurs coups ; `zone` touche plusieurs adversaires, `pres` est la distance jusqu'à laquelle le coup porte sans qu'il recule), `ecrasement.ts` (attraper et écraser, un mouvement à part). `tests/combattre.ts` aide à essayer un combat sans écran.
- Les formes, à l'image : `src/affichage/formes/`. `metamorphose.ts` les fait pousser, rentrer et viser ; `lame.ts` ; `tentacules.ts`, `gestes.ts` (ce que veut le muscle à chaque pose : longueur, force, crochet, `front` qui se raidit de l'épaule au bout, `tourne` pour balayer, `accroche` pour tenir) et `muscle.ts` (26 maillons avec leur poids et leur élan, 240 fois par seconde quelle que soit la machine). Rien n'est dans le modèle : tout se dessine à chaque image à partir de ses os, et `uSansBras` cache le bras remplacé. `Calque`, dans `animations.ts`, pose une animation sur quelques os seulement. Les animations sont dans `animations_formes.py`, `animations_lame.py` et `animations_tentacules.py`.
- Toute nouvelle encre reprend celle de la course : `peindreEnLiquide` dans `masse.ts` (une `Peau` de gouttes, noire et luisante) et `peindreEnGerbe` dans `vague.ts` (les coups de pinceau).
- Planer : `src/simulation/mouvements/planer.ts`, et `src/affichage/jets.ts` (des points lancés de chaque main, un ruban peint au pinceau et trois fils liquides enroulés autour).
- L'encre qui part d'une main : `bras.ts` donne le creux de sa main et la direction de son bras. Main et manche noires : `manches.ts`. Chaque pouvoir appelle `couvrir` à chaque image ; le dessin est dans `nuanceurs/fondu.glsl`, à partir des mesures de `membres.ts`.
- Les traits de pinceau communs à la vague, au rail et aux jets sont dans `nuanceurs/pinceau.glsl`.
- Course d'encre à l'image : `course-encre.ts` (chef d'orchestre), `rebond.ts` (le rythme), `masse.ts` (gouttes tenues par des ressorts), `peau.ts` (la surface), `vague.ts` (gerbes au pinceau), `chemin.ts` (par où il est passé).

## Pièges connus

- Repère : +z devant au départ, x positif à gauche ; cap = `atan2(vx, vz)`.
- Le dessin se fait en deux passes (aplats, puis données du trait). Un objet à matériaux propres passe par la loge de son perso, `loge.ajouter({ aplats, encre, ombre })`, et part avec lui.
- Les mots peints partagent une image presque pleine : au-delà, le jeu ne démarre plus. Réutiliser les mots, ou réduire leur finesse dans `planche.ts`.
- Dans `principal.ts`, chaque action a son cas : une action oubliée ouvrait le menu.
- Cinq appuis de suite sur Maj ouvrent les « touches rémanentes » de Windows.

## Jamais vérifié

La fluidité sur une vraie machine (surtout l'encre liquide), les sons à l'oreille, une vraie manette côté Claude, l'image et la caméra de la course d'encre dans un couloir étroit.

Le calcul, lui, a été essayé dans des couloirs de 0,9 à 3 m (90 trajets simulés, essai non gardé dans `tests/`) : il ne traverse jamais les murs et ne reste pas coincé.

## La suite

1. Longueur du rail : « ça va », il reste à 28 m.
2. Le rebond et la manette sont validés (24 décembre). La propulsion du fouet, refaite vers l'avant le 25, est validée (26 décembre).
3. Le combat : la suite, un par un (voir « Nouvelle direction »). Le style et le score passent après.
4. Plus tard, la ville. De toit en toit, il faudra de la réflexion pour garder le parkour utile : avec un second saut et deux dashs, un vide de 27 m se passe presque toujours sans prise ; 34 m et 7 m plus haut, 4 fois sur 10. Le fouet, la course d'encre, le rail et le vol plané n'étaient pas comptés.

Le bruit du vent, qui montait avec la vitesse, a été retiré à sa demande (24 décembre) : ne pas le remettre.

Encore à trancher avec lui : l'hébergement final, le nom définitif, et l'accord de l'artiste « inyxhood », cité dans l'ancien doc.
