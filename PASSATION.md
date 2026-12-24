# Passation d'Inkbox

À lire en entier avant de toucher au code. Le `README.md` donne le détail des touches, des pouvoirs et des dossiers.

## Où reprendre

- **Dernière version** : `main`. Tout y est fusionné depuis le 24 décembre (pull requests 1 à 8), jusqu'à l'esquive. La pull request 9 (bruit du vent retiré, combat au sol plus riche) attend qu'il dise de fusionner.
- Partir de `main`, sur une nouvelle branche ou une branche remise à jour. Ne fusionner que si Théo le dit.
- Deux Claude en parallèle : une branche chacun, des morceaux séparés, et récupérer le travail de l'autre avant de commencer.
- Version jouable en ligne : https://claude.ai/artifact/JGByc1Cfwig8cAeVQCtorT (privée, sur le compte actuel de Théo : c'est elle qu'on met à jour).
- GitHub Pages : https://7evenow.github.io/inkbox/ (dépôt passé en public par Théo le 24 décembre). `.github/workflows/pages.yml` construit et met en ligne à chaque arrivée sur `main` ; dans les réglages, Pages, Source doit être sur « GitHub Actions ».
- L'ancienne, publique : https://claude.ai/artifact/8HBKSYzGHQNc4HF94uutai. Elle est sur un autre compte et ne peut plus être mise à jour d'ici.

## Lancer, tester, publier

- Node 22. `npm install`, puis `npm run dev`.
- `npm run verifier` : types, tests, build (environ 15 s). La même vérification tourne sur GitHub à chaque envoi. Vitest seul ne vérifie pas les types.
- Publier : `npm run build`, puis envoyer tout `dist/`. Chemins relatifs, aucun serveur nécessaire. Le perso est rangé dans le code (`?inline`), car un artifact peut refuser un fichier `.glb`.
- Sources du perso : `sources-perso/` (scripts Blender en Python, `combat/perso.blend` et `combat/perso.glb` : la version complète la plus récente, avec toutes les animations ; `dessins/` : les dessins de Théo). Les scripts de `parkour/`, `pouvoirs/` et `combat/` prennent les autres modules dans le dossier du dessus.
- Construire le perso marche sans Blender installé : `pip install bpy numpy scipy scikit-image pillow shapely trimesh`, puis `python combat/construire_avec_combat.py DOSSIER` (environ 2 min). Le 24 décembre, le résultat était identique au modèle validé, avec les animations « Rail », « Planer » et les douze du combat en plus.
- `npm run alleger-perso` refait `src/affichage/perso.glb` à partir du modèle complet.
- Pour contrôler l'image sans carte graphique : Playwright, `requestAnimationFrame` neutralisé, puis `window.inkbox.partie.avancer(1/60, demande)` et `.dessiner()`, et assembler les images en planche. Très utile pour juger un mouvement.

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
| 4. Fouet | Fusionné. Vol validé (« Ok c'est top de fou »). Propulsion plus tolérante validée |
| 4. Course d'encre | Fusionné. « au global c'est top ». Dernier réglage du rebond (plus épais, plus élastique) validé |
| 4. Rail d'encre | Deuxième version, fusionnée. Il a refusé l'allure de la première (« pas tres beau », « il ce crée bizarement devant les pieds ») : l'encre part maintenant de sa main. Il a répondu « Ok bien » |
| 4. Jambes d'encre après une chute de 9 m | Fusionné. Refaites avec l'encre de la course, il a répondu « pas mal » |
| 4. Planer | Fusionné. Corrigé deux fois sur le second saut, puis validé (« parfait ») |
| 5. Animations de combat | Fusionnées, montrées en vidéo : « c'est trop bien » |
| 5. Combat, première étape | Fusionné. « ok c'est une tres bonne base » |
| 5. Combat, deuxième étape : l'esquive | Fusionné. « ok bien », et il a demandé la suite |
| 5. Combat, troisième étape : plus de coups, des fins, une garde | Dans la pull request 9, à essayer par lui |
| 4. Manette refaite | Validée, fusionnée |

Abandonnés par Théo le 24 décembre : la flaque, le ralenti et les ailes (« ne vont pas etre intégré »). Ne plus les proposer. La liste des pouvoirs prévus était donc finie ; il a ensuite demandé de planer.

Pas encore faits : le style (figures, score), le graffiti et la ville. Il trouvait le style « trop tôt » avant les pouvoirs.

## Nouvelle direction : le combat (24 décembre)

Théo : « l'idée du jeux evolue de mon coté le coté jett set radio est moins ce que je veux je voudrai presque ajouter du combat », puis « comme le combat dans le jeux spiderman sur ps5 mélanger a infamous ».

Il a dit oui à la proposition, avec une exigence : « il faut penser correctement au animation on doit garder le meme niveau de qualité pour ne pas faire cheap », et « on ne lésine pas sur les animations meme si le fichier deviens un peu lourd ».

- Un combat toujours en mouvement, qui ne casse pas le rythme du parkour.
- **Validé : les animations** (« c'est trop bien », sur une vidéo). Dix-sept animations dans `sources-perso/combat/animations_combat.py` : la garde, trois coups au sol (direct, crochet, coup de pied retourné), l'uppercut, trois coups en l'air (direct, pied, marteau), celles de l'adversaire (encaisse, soulevé, emporté, écrasé), puis, pour l'esquive et pas encore vues par lui, l'attaque, le vertige et trois esquives. `IMPACT` y dit quand chaque coup touche. La pose de fin d'un coup est le début du suivant.
- **Validé : la première étape jouable** (« ok c'est une tres bonne base »). Trois mannequins d'encre à gauche du départ, qui se reforment. Un appui le jette sur le plus proche (8 m), ou sur celui vers lequel il pousse ; trois coups s'enchaînent, le dernier l'envoie au loin. Touche gardée 0,2 s : il l'envoie en l'air et monte avec lui, puis trois autres coups, le dernier l'écrase au sol. Le fouet sur un mannequin le ramène devant lui (16 m). Un saut ou un dash coupe un coup qui a touché, et toucher rend le second saut. Tout se règle dans « Combat ».
- **Fait : l'esquive** (24 décembre, « ok bien »). Une fois frappés, les mannequins se défendent, un à la fois, puis se calment après 9 s sans coup. 0,75 s avant leur coup, des traits vibrent autour de la tête du perso, plus longs du côté du danger, et l'encre de l'attaquant rougit ; les traits passent au jaune à 0,32 s. Près d'un adversaire en colère, Ctrl / B esquive au lieu de glisser : en arrière sans direction, une roue sur le côté, ou par-dessus lui en poussant vers lui. Dans le jaune, l'esquive est parfaite : l'attaquant reste sonné 1,8 s, et le coup suivant le vise et l'envoie tout de suite au loin. Esquive, dash et course d'encre ne se font pas toucher. Touché, le perso recule et perd son enchaînement : il n'y a pas encore de vie.
- **Fait, à essayer par lui : un combat au sol plus riche** (24 décembre). Claude trouvait trois coups au sol trop peu, Théo a dit « ok va pour ca », puis, après la vidéo des animations : « le coup de pied vers le bas est chelou mais un salto coup de pied marteau ca pourrai rendre mieux », et de tout intégrer sans refaire de vidéo. Les touches n'ont pas changé, c'est la situation qui choisit (`enchainement.ts`) :
  - trois coups, puis une fin au quatrième appui. Quatre suites tournent (direct, crochet, revers, genou, coup de pied droit) ; genou sauté si l'autre est à plus de 4,2 m, coude s'il est dans son dos ;
  - les fins, dans cet ordre : balayage si un autre est à moins de 1,9 m, poussée si un mur est à moins de 4,2 m derrière, lasso (`lasso.ts`) si un autre est entre 2,6 et 10 m avec la place de tourner (jamais deux fois de suite), sinon tour à tour salto marteau, coup de pied retourné, appui puis salto arrière ;
  - les mannequins en colère se couvrent une fois sur quatre (« Ils se couvrent » dans « Combat »). Le coup gardé ouvre leur garde, et le coup suivant finit. Au bout de trois coups parés, ils ripostent : une esquive parfaite marche donc aussi ;
  - projetés contre un mur, ils s'y écrasent et glissent jusqu'au sol. Lancés au fouet, ils renversent les autres.
  - Animations : `sources-perso/combat/animations_coups.py`. « Salto » est déjà le nom de la figure du second saut : le coup s'appelle « Salto marteau ».
- **En cours : ses deux formes** (24 décembre). Aux tirs d'encre, il a préféré « un truc a la prototype » : « modifier des partie de sont corp pour gagner des abilite ou maniere de ce battre ». Puis, avec deux images : « un bras lame comme ca, des tentacules pour la distance pour commencer ». Références : le bras lame du jeu Prototype (grand croissant, fil clair, chairs tressées, épines) et des bras changés en faisceaux de fibres qui fouettent, piquent et attrapent.
  - Fait : l'allure des deux formes (`src/affichage/formes/`) et dix animations (`sources-perso/combat/animations_formes.py`), montrées en vidéo (`/mnt/project-files/combat/animations-formes-v1.mp4`). Son retour : « la lame est pas dans le bon sens ». Corrigé (`bras-lame-v2.mp4`) : au repos elle pend devant lui comme sur sa référence, et `lame.axe` donne l'axe du coup, pour que le tranchant passe toujours en premier. Puis : « petit probleme a la transformation l'épaule ce retourne pour la mettre dans le bon sens ». Corrigé (`bras-lame-v3.mp4`) : il jette le bras sur le côté et non plus en arrière, la lame naît déjà dans son sens et roule par le plus court chemin, et les fibres tiennent à l'épaule (`vrille`). À l'intégration, garder petite l'éclaboussure de la transformation : grande, elle cachait l'épaule. Puis : « Je trouve la lame trop grossière ». Redessinée (`bras-lame-v4.mp4`, `bras-lame-v4.jpg`) : un tiers moins large et moins épaisse, un fil net et étroit, des crans taillés dans le tranchant (`CRANS`, `ERGOT`) à la place des épines, deux fois plus de fibres mais fines, un corps noir calme sans grands reflets blancs. Sa réponse : « Ok la ça me plaît plus on va revoir les tentacule aussi ». Lame validée. Tentacules redessinées (`tentacules-v2.mp4`, `tentacules-v2.jpg`) : au repos une courbe en S (`REPOS`), un cœur violet qui luit entre des fibres noires plus fines, des bouts en crochet ; « Attrape » ligote tout le corps. Pièges : trop de fibres fines font une queue de cheval ; à l'intégration, garder fine la traînée du fouet (0,32) et petites les éclaboussures. Sa réponse : « Je trouve ça asser mauvais autant dans la transformation que dans les animations de combat c’est pas au niveau de ce qu’on veux ». Refait de zéro (`tentacules-v3.mp4`) : les tentacules ne suivent plus le bras avec du retard, elles ont leurs propres poses clés (`trajets.ts`), rejointes au ressort. La transformation : elles crèvent ses bras en gerbe, montent, claquent au sol. Le fouet est une pirouette sautée, la pique se dresse en scorpion puis traverse, « Attrape » saute et écrase. Leçon : dessiner l'élan, le contact exact à l'instant `IMPACT` et la retombée ; un mouvement qui sort seul d'une formule fait pauvre. Sa réponse : « Ouais vraiment je les aime pas peut être trop long ou articuler bizarrement ça fais pas naturel cherche des refs pour mieux les faire ». Refait (`tentacules-v4.mp4`, `tentacules-v4.jpg`) avec une vraie physique de muscle (`muscle.ts`). Ce que disent les références : une pieuvre allonge le bras par un pli qui court de la base au bout ([étude](https://pubmed.ncbi.nlm.nih.gov/8929436/)) ; pour Hank, dans Le Monde de Dory, la courbe du corps continue dans le bras sans cassure ([SIGGRAPH](https://history.siggraph.org/wp-content/uploads/2022/09/2016-Talks-Talbot_Designing-an-Interaction-with-an-Octopus.pdf)) ; le fouet de Prototype ne s'allonge que pour frapper ; sur la planche de Théo, elles s'arrêtent aux genoux et un seul bras frappe. Donc : 1,16 m au repos au lieu de 2,5 m, plus ni coude ni poignet, un bras frappe et l'autre l'équilibre. Le fouet n'est plus une pirouette (les tentacules s'enroulaient autour de lui) : les pieds restent plantés et la hanche mène. Pas encore branché dans le jeu, ni dans `perso.glb` : on attend son avis.
  - Rien n'est dans le modèle : la lame et les fibres se dessinent à chaque image à partir de ses os, et la lame plie parce que sa pointe suit son bras avec du retard (`traine.ts`). Les tentacules partent de l'épaule. `muscle.ts` est une chaîne de 26 maillons qui ont chacun leur poids et leur élan, calculée 240 fois par seconde quelle que soit la machine ; elle s'amortit elle-même, sinon elle oscille sans fin. `gestes.ts` dit seulement ce que veut le muscle à chaque pose (longueur, force, crochet, `front` qui se raidit de l'épaule au bout, `tourne` pour balayer, `accroche` pour tenir). `Tentacules.avancer` prend le nom de l'animation, où elle en est, et la `Cible`. `uSansBras` cache le bras qu'elles remplacent.
  - Proposé, à confirmer dans le jeu : une touche pour changer de forme (A au clavier, Y à la manette), les mêmes touches pour frapper, une forme consomme de l'encre et frapper en rend.
- **Ensuite** : poings massue (casser une garde, écrasement depuis le haut), traverser l'ennemi en dash à la lame, vrais ennemis.
- Touches : frapper sur le clic gauche et X / carré ; le rail sur F et LT seulement, le dash sur le clic droit, K et LB seulement.
- La glisse sur le décor et le score sont mis de côté.

## Commandes

| Action | Clavier et souris | Manette |
| --- | --- | --- |
| Sauter, second saut ; gardé en l'air : planer ; gardé à l'arrêt : super saut | Espace | A / croix |
| Glisser, lâcher prise ; en combat : esquiver | Ctrl ou C | B / rond |
| Course d'encre (garder) | Maj | RT / R2 |
| Frapper ; gardé : envoyer en l'air | Clic gauche ou J | X / carré |
| Rail d'encre (garder) | F | LT / L2 |
| Fouet (gardé au sol : tend plus fort ; sur un adversaire : le ramène) | E | RB / R1, Y |
| Dash, là où regarde le joueur | Clic droit ou K | LB / L1 |
| Capuche | H | Croix haut |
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
- Rail d'encre : `src/simulation/pouvoirs/rail.ts` (la glisse) et, à l'image, `rail.ts` (chef d'orchestre), `ruban.ts` (le trait de pinceau, dessiné par `nuanceurs/ruban.glsl`, partagé avec les jets), `filets-main.ts` (l'encre qui quitte ses doigts). Ce qui se dessine devant lui est deviné à partir de son virage du moment : il répond donc tout de suite.
- Jambes brisées : `src/simulation/mouvements/jambes.ts` (quand, et combien de temps), `src/affichage/jambes.ts` (la flaque, l'encre qui remonte) et `eclat.ts` (la gerbe du choc). Rien n'est découpé dans le modèle : il s'enfonce dans le sol, `uSol` cache ce qui passe dessous, `uJambes` noircit ses jambes.
- Combat : `src/simulation/combat/`. `coups.ts` (la liste des coups : durée, moment où ça touche, distance, effet), `combat.ts` (qui il vise, ceux qui se bousculent), `enchainement.ts` (quel coup vient ensuite), `coup.ts`, `lasso.ts` et `attraper.ts` (trois mouvements comme les autres), `mannequin.ts` (l'adversaire : encaisse, se couvre, attaque, vole, éclate, se reforme), `menace.ts` (qui attaque, et quand), `esquive.ts` et `encaisser.ts` (deux autres mouvements ; `intouchable` dans le contrat dit qu'aucun coup ne porte). À l'image : `coups.ts` (trait de pinceau, éclair, gerbe), `mannequins.ts`, `signe.ts` (les traits autour de sa tête). Un mannequin est `perso.dedoubler()` : même modèle, son propre squelette et ses propres valeurs de fondu ; `rendu.habiter` le dessine. La vue donne tout ce que l'image montre (`vue.frappe`, `vue.mannequins`, `vue.prise`).
- Un coup ajouté : son animation dans `animations_combat.py` ou `animations_coups.py`, sa ligne dans `coups.ts` de la simulation, et son dessin dans `DESSINS` de `affichage/coups.ts`.
- Toute nouvelle encre reprend celle de la course : `peindreEnLiquide` dans `masse.ts` (une `Peau` de gouttes, noire et luisante) et `peindreEnGerbe` dans `vague.ts` (les coups de pinceau).
- Planer : `src/simulation/mouvements/planer.ts`, et `src/affichage/jets.ts` (des points lancés de chaque main, un ruban peint au pinceau et trois fils liquides enroulés autour).
- L'encre qui part d'une main : `bras.ts` donne le creux de sa main et la direction de son bras. Main et manche noires : `manches.ts`. Chaque pouvoir appelle `couvrir` à chaque image ; le dessin est dans `nuanceurs/fondu.glsl`, à partir des mesures de `membres.ts`.
- Les traits de pinceau communs à la vague, au rail et aux jets sont dans `nuanceurs/pinceau.glsl`.
- Course d'encre à l'image : `course-encre.ts` (chef d'orchestre), `rebond.ts` (le rythme), `masse.ts` (gouttes tenues par des ressorts), `peau.ts` (la surface), `vague.ts` (gerbes au pinceau), `chemin.ts` (par où il est passé).

## Pièges connus

- Repère : +z devant au départ, x positif à gauche ; cap = `atan2(vx, vz)`.
- Le dessin se fait en deux passes (aplats, puis données du trait). Un objet à matériaux propres passe par `rendu.ajouter({ aplats, encre, ombre })`.
- Les mots peints partagent une image presque pleine : au-delà, le jeu ne démarre plus. Réutiliser les mots, ou réduire leur finesse dans `planche.ts`.
- Dans `principal.ts`, chaque action a son cas : une action oubliée ouvrait le menu.
- Cinq appuis de suite sur Maj ouvrent les « touches rémanentes » de Windows.

## Jamais vérifié

La fluidité sur une vraie machine (surtout l'encre liquide), les sons à l'oreille, une vraie manette côté Claude, l'image et la caméra de la course d'encre dans un couloir étroit.

Le calcul, lui, a été essayé dans des couloirs de 0,9 à 3 m (90 trajets simulés, essai non gardé dans `tests/`) : il ne traverse jamais les murs et ne reste pas coincé.

## La suite

1. Longueur du rail : Claude le trouve un peu trop fort à 28 m et a proposé d'essayer 18 m : pas encore répondu.
2. Le rebond, la manette et la propulsion du fouet sont validés (24 décembre).
3. Le combat : la suite, un par un (voir « Nouvelle direction »). Le style et le score passent après.
4. Plus tard, la ville. De toit en toit, il faudra de la réflexion pour garder le parkour utile : avec un second saut et deux dashs, un vide de 27 m se passe presque toujours sans prise ; 34 m et 7 m plus haut, 4 fois sur 10. Le fouet, la course d'encre, le rail et le vol plané n'étaient pas comptés.

Le bruit du vent, qui montait avec la vitesse, a été retiré à sa demande (24 décembre) : ne pas le remettre.

Encore à trancher avec lui : l'hébergement final, le nom définitif, et l'accord de l'artiste « inyxhood », cité dans l'ancien doc.
