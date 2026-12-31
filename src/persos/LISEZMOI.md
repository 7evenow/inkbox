# Les persos : un dossier et une fiche chacun

À lire avant de toucher à un perso, ou d'en ajouter un.

**La règle de Théo** (26 décembre 2026) : « un perso soit lié à ses animations, ses sons, son HUD, et que ce soit rien qu'à lui, et que quand c'est ce personnage qui est joué, c'est ses animations, ses pouvoirs, ses machins qu'on vient chercher. En fait, c'est tout simple. » Les persos ne partagent que les mouvements de base : courir, sauter, glisser, s'agripper aux obstacles.

Trois phrases à retenir :

1. **La base suffit pour jouer.** Sans rien de plus qu'un modèle et un nom, un perso court, saute, glisse, roule, franchit, grimpe, se suspend.
2. **Tout ce qu'un perso a de plus est dans son dossier**, et sa fiche (`index.ts`) dit où. Le jeu ne lit que la fiche du perso choisi.
3. **Partout le même geste** : la base a une classe, le perso l'étend dans son dossier, récrit ce qui change pour lui, et appelle `super` pour le reste.

Sommaire : [qui a quoi](#qui-a-quoi), [ce qui se passe quand on en choisit un](#ce-qui-se-passe-quand-on-en-choisit-un), [ajouter un perso](#ajouter-un-perso), [lui donner quelque chose](#lui-donner-quelque-chose), [les questions de la base](#les-questions-que-la-base-lui-pose), [son modèle](#son-modèle), [interdits](#interdits), [pièges](#pièges), [tests](#tests), [avant de mettre en ligne](#avant-de-mettre-en-ligne).

## Qui a quoi

| | À tous | À un perso, dans `src/persos/<nom>/` |
| --- | --- | --- |
| Bouger | `simulation/mouvements/` : course, sauts, glissade, roulade, murs, barres, poteaux, gouttières | ses mouvements à lui, glissés à leur place dans la table |
| Pouvoirs, armes, combat | rien | `simulation/` |
| Touches | bouger, sauter, glisser, et celles de la page (`commandes/touches.ts`) | `touches.ts` |
| Réglages | course, saut, glisse, parkour, caméra, dessin… (`reglages.ts`) | `reglages.ts`, avec ses propres onglets dans le panneau |
| Modèle, couleurs | rien | `<nom>.glb`, `teintes.ts` |
| Animations | les 28 de base (`affichage/mouvements.glb`) | les siennes, dans son `.glb` ou à part (`gestes`) |
| Gestes, effets, caméra | ceux des mouvements de base (`affichage/`) | `affichage/` |
| Sons | pas, sauts, réceptions, prises (`son/bruits.ts`) | `son/` |
| HUD | rien | `interface/`, et son `hud.css` |
| Adversaires, ville, rendu | tout | rien |

Un perso prend aussi à la base ses **outils de dessin**, qui ne disent rien d'un perso en particulier : `FormeVive`, `Ruban`, `Sillage`, `Brins` (mèches et étoffes qui traînent), `Loge`, `materiau`.

## Ce qui se passe quand on en choisit un

```text
principal.ts     « premier » est choisi (accueil, panneau, ou P)
persos/troupe.ts   lit son modèle, et garde ses réglages dans son tiroir        → Pret
partie.ts          ferme l'ancien, ouvre le nouveau                             → Incarnation
incarnation.ts       ses touches     ← fiche.touches
                     ses pouvoirs    ← fiche.pouvoirs(ses réglages)             → jeu.pouvoirs
                     sa présence     ← fiche.presence(outils)                   → ce qu'on voit et entend
                     son HUD         ← fiche.hud(sa présence, sa place)         → <div class="perso-<nom>">
```

Changer de perso ferme toute l'`Incarnation` du précédent : sa `Loge` retire de l'image tout ce qu'il y avait posé, sa place dans la page s'en va avec son HUD, ses sons s'arrêtent. **Rien ne passe de l'un à l'autre**, et rien n'est à nettoyer à la main tant qu'on pose ses objets dans sa loge et son HUD dans sa racine.

Seuls `principal.ts`, `partie.ts`, `incarnation.ts`, `persos/tous.ts` et `persos/troupe.ts` savent qu'il existe plusieurs persos. Aucun autre fichier commun ne demande jamais lequel est en jeu.

Théo veut que, plus tard, on en change à un endroit bien précis de la ville. La touche P et le choix dans le panneau ne sont là que pour essayer : ce jour-là, il suffira d'appeler `choisir(qui)` (`principal.ts`) depuis cet endroit, et de retirer P de `commandes/touches.ts`.

## Ajouter un perso

1. **Son modèle** : `npm run alleger-perso -- chemin/vers/son-modele.glb src/persos/<nom>/<nom>.glb`. Il doit avoir le squelette commun ([son modèle](#son-modèle)). `<nom>` : en minuscules, sans espace ni accent, il sert de nom de dossier et de classe CSS.
2. **Ses couleurs**, `teintes.ts` : une par matière de son modèle, au même nom.
3. **Sa fiche**, `index.ts`. Cinq lignes suffisent pour qu'il soit jouable :

   ```ts
   import type { FicheDePerso } from '../contrat'
   import { TEINTES } from './teintes'

   export const nouveau: FicheDePerso = {
     nom: 'Le nom que voit le joueur',
     apparence: { modele: () => import('./nouveau.glb?inline'), teintes: TEINTES },
   }
   ```

4. **Sa ligne au registre**, `src/persos/tous.ts` : `PERSOS = { premier, deuxieme, nouveau }`. L'ordre est celui de l'accueil, et le nom de la ligne est celui du dossier.
5. **Sa ligne dans la visionneuse et dans le studio**, `CORPS` dans `outils/visionneuse/visionneuse.ts` et dans `outils/studio/acteur.ts`. Le compilateur les réclame.
6. `npm run verifier`. Les tests de base, ceux des fiches et ceux de la page le prennent tout seuls.

C'est tout : l'accueil, le panneau, la touche P et la mémoire du navigateur le connaissent déjà. Il court, il saute, il s'agrippe, et n'a aucun pouvoir.

## Lui donner quelque chose

**Le modèle à copier : `tests/perso-d-essai/`.** C'est le plus petit perso qui ait un peu de tout (un mouvement, une touche, un réglage, un événement, un geste, un effet, un bruit, un HUD), une vingtaine de lignes par fichier. Il n'est pas dans le jeu, mais les tests le jouent dans la vraie page : il marche donc toujours. Pour voir plus grand, le premier perso est rangé pareil.

```text
src/persos/<nom>/
  index.ts                  sa fiche : tout part de là
  <nom>.glb, teintes.ts     son modèle, ses couleurs
  reglages.ts               ses valeurs, nommées
  touches.ts                ses touches, et leur ligne d'aide
  simulation/
    pouvoirs.ts             class … extends Pouvoirs : tout son état, et ses réponses à la base
    evenements.ts           ce qui n'arrive qu'à lui
    jeu.ts                  les types Jeu et Mouvement, vus par lui
    un fichier par mouvement
  affichage/
    presence.ts             class … extends Presence : réunit tout ce qui se voit et s'entend
    gestes.ts               class … extends Gestes : ses animations
    un fichier par effet
  son/bruits.ts             class … extends Bruits
  interface/hud.ts, hud.css
```

On ne crée que ce dont il a besoin. Les recettes :

### Un mouvement ou un pouvoir

1. `simulation/<lui>.ts` : un objet `Mouvement` (le contrat est dans `src/simulation/mouvements/contrat.ts`). `peutCommencer`, `commencer`, `avancer` (qui renvoie le nom du mouvement suivant, ou `null` pour continuer), et `finir` si quelque chose doit s'arrêter avec lui. `coupe: true` pour un pouvoir qui interrompt même une prise, `tient: true` s'il suit un chemin que rien ne coupe.
2. L'ajouter à `mouvements` dans sa classe de pouvoirs : `composer({ 'saut de chat': [bond] })`. À gauche, le mouvement commun **juste avant lequel** il passe : la table va du plus fort au plus faible. Avant `saut de chat`, il passe avant tout.
3. Son état (jauge, temps, cible) est un champ de sa classe de pouvoirs, jamais de `Jeu`. Le remettre à zéro dans `revenir` si R doit l'effacer.

Tout avance par pas de 1/120 s, sans hasard et sans rien savoir de l'image : la même partie donne toujours le même résultat, et un robot peut la rejouer sans écran.

### Une touche

`touches.ts` : `{ action, clavier, souris, manette, aide }`. Elle arrive dans `presser(jeu, action)` à l'appui (renvoyer `true` si elle a servi), et dans `garder(action, oui)` à chaque image. Chaque perso a les siennes : deux persos peuvent se servir de la même place, le jeu n'écoute que celles du perso en jeu.

Les touches communes ne bougent pas : `reunir` refuse deux actions sur la même place, et un perso qui en déplacerait une. S'il fait autre chose avec Espace ou Ctrl, il récrit seulement leur ligne d'aide (`{ action: 'glisse', aide }`) et répond le premier dans `presser`.

### Un réglage

`reglages.ts` : `fiche('Nom', départ, [min, max, pas], 'unité', 'Aide.')`. Son onglet apparaît tout seul dans le panneau, sous son nom, et la valeur est gardée dans le navigateur sous `<nom>.<groupe>.<réglage>`. Le lire par `jeu.pouvoirs.reglages`, à chaque pas : jamais le recopier au départ, sinon le curseur ne ferait rien.

### Un événement

`simulation/evenements.ts` : un type `{ nom: 'bond' }`, avec ce dont l'image a besoin. `jeu.signaler({ nom: 'bond' })` dans la simulation, et tout le monde y réagit de son côté : effets, gestes, bruits, HUD. C'est le seul chemin de la simulation vers l'image. Le nom ne doit pas être un de ceux de la base (`src/simulation/evenements.ts`).

### Sa présence : gestes, effets, sons, caméra

`affichage/presence.ts` réunit six parties. Recopier la liste et y mettre les siennes :

```ts
function lesSiennes({ moule, loge, son }: Outils<Jeu>) {
  const corps = new Perso(moule)
  return { corps, vue: new Vue(), gestes: new MesGestes(corps), poussiere: new Poussiere(loge), bruits: new MesBruits(son), consignes: new Consignes() }
}
```

| Partie | Ce qu'elle fait | L'étendre pour |
| --- | --- | --- |
| `Perso` | son corps à l'image | changer de tenue, avoir ses propres nuanceurs |
| `Vue` | l'état du jeu, lissé entre deux pas | montrer un état à lui : y lire `jeu.pouvoirs` |
| `Gestes` | choisit et mélange ses animations | jouer les siennes : récrire `choisir`, avec `faire` (un geste, de 0 à 1) et `tenir` (une boucle) |
| `Poussiere` | sous ses pieds, contre les murs | la changer de couleur ou l'éteindre |
| `Bruits` | pas, sauts, prises | ajouter les siens dans `reagir`, avec `this.atelier` |
| `Consignes` | ce qu'il demande à la caméra | reculer, ouvrir le champ, passer de côté |

Elle reçoit `entrer` une fois, à son arrivée. Puis la partie l'appelle toujours dans cet ordre, à chaque image : `rythme` (son ralenti), `reagir` par événement, `bouger` (avec `preparer` juste avant la pose), `suivre` (les effets), `filmer`. Glisser le sien avant ou après `super`.

- **Un effet** : une classe qui reçoit la `loge` et y pose ses formes (`FormeVive`, `Ruban`, ou `loge.ajouter()`), avec `partir` et `avancer(dt)`. Jamais `scene.add` : ce qui n'est pas dans la loge resterait à l'image après lui. S'il doit éclairer la rue autour de lui, une explosion par exemple : `loge.luire()` à chaque image, de jour comme de nuit.
- **Une animation à lui** : dans son `.glb`. Donner son nom au constructeur de `Gestes` (`super(corps, ['Sa pose'])`), puis `this.faire('Sa pose', place)` dans `choisir`. Sans animation à lui, il peut se servir de toutes celles de la base.
- **S'agripper à sa façon** : étendre `GestesDeParkour`, et le donner en troisième à `Gestes`.
- **Un choix dans le panneau** (une tenue) : `choix` dans sa présence. Avec `action`, une de ses touches le change aussi.
- **L'image qui claque** : `eclair`. Il reste à l'arrêt pour qui préfère une image calme, sans rien faire de plus.

### Un HUD

`interface/hud.ts` : `montrer(dt)` à chaque image, `reagir(evenement)`. Il ajoute ses éléments à la `racine` qu'il reçoit, avec `creer`, et lit `presence.outils.jeu.pouvoirs`. Son style est dans `interface/hud.css`, **entièrement** à l'intérieur de `.perso-<nom> { … }` ; ses `@keyframes` s'appellent `<nom>-…`.

## Les questions que la base lui pose

La base ne connaît aucun pouvoir. Quand un mouvement commun peut se passer autrement pour quelqu'un, elle pose une question, et `src/simulation/pouvoirs.ts` a la réponse de tout le monde. Un perso récrit celles qui changent pour lui : court-il plus vite (`allure`), passe-t-il les bords sur sa lancée (`passeLesBords`), retombe-t-il à sa façon (`retombeASaFacon`), que devient son saut s'il garde Espace (`suiteDuSaut`), les coups le touchent-ils (`intouchable`, `pare`)… Chacune a son commentaire.

**S'il en manque une**, l'ajouter à `Pouvoirs` avec la réponse de tout le monde (`false`, `1`, `null`), la poser dans le mouvement commun, et y répondre dans le dossier du perso. La formuler comme une question sur ce qui arrive, jamais sur un pouvoir : `passeLesBords`, pas `estEnCourseDEncre`. Pareil à l'image : une méthode vide dans la classe de base, que le perso récrit.

Jamais `if (perso === 'premier')`, nulle part. Si l'envie en vient, il manque une question.

## Son modèle

- **Le squelette commun** : les 48 os de `affichage/mouvements.glb`, aux mêmes noms, au même repos, accrochés aux mêmes parents. Sinon les animations de base le tordent. `tests/persos.test.ts` compare chaque os et dit lequel a bougé. Le plus simple : partir de `sources-perso/construire_perso.py`, comme `sources-perso/deuxieme/construire_deuxieme.py`.
- **Ou le corps commun** (`corpsCommun: true` dans son `apparence`, corps `CorpsCommun`) : une seule peau, de vrais doigts, des habits à deux faces et peints, des pans en toile. Il se construit dans `sources-perso/commun/`. Tous les gestes, faits pour le squelette d'avant, lui sont transposés au chargement (`affichage/transposition.ts`) : les pieds près du sol et les mains pliées gardent leur place. Rien à refaire ni à recopier. C'est le cas du deuxième. Ses gestes refaits le sont sur son propre squelette : voir `sources-perso/deuxieme/natifs/LISEZMOI.md`.
- **Ses os à lui** (cheveux, cape, queue) : autant qu'il veut, avec des noms que la base n'a pas. Deux façons de les faire vivre : `Brins`, qui les fait traîner tout seuls (voir `persos/deuxieme/affichage/souplesse.ts`), ou des animations.
- **Ses animations** : dans son `.glb`. À nom égal avec une de la base, la sienne la **remplace** pour lui seul : c'est ainsi qu'il court à sa façon. Sauf si elle ne bouge que ses os à lui : alors les deux se jouent **ensemble**, et ses cheveux ont leur mouvement pendant la course de tous. C'est ce que font les mèches du premier.
- **Ses pièces**, au plus 127. Dans leurs `extras` : `formes` (les tenues où on la voit, vide : toujours), `dessin: 1` (un motif posé sur une autre pièce) et `couche` (l'ordre des motifs), `meme` (elle partage le trait d'une autre pièce).
- **La durée et la vitesse de ses animations** : `animations`, en JSON, dans les `extras` de l'armature : `{ "Course": { "duree": 0.6, "boucle": true, "vitesse": 5.5 } }`. `construire_perso.py` l'écrit.
- **Le regarder** : `npx vite build -c outils/visionneuse/vite.config.ts`.

Le premier est à part : son fichier source portait tout, pour tout le monde. `npm run decouper-premier` en tire les mouvements communs, les mannequins, et ce qui est à lui. **Changer une animation de base se fait donc là**, et tous les persos en profitent.

## Interdits

`tests/frontieres.test.ts` lit le code et refuse chacun d'eux. Quand il échoue, c'est le code qui est mal rangé, pas le test.

- Un fichier commun qui va chercher quelque chose dans le dossier d'un perso, ou qui en nomme un.
- Un perso qui va chercher quelque chose chez un autre. Ce qui sert à deux persos se **recopie** s'il est à eux, ou **monte dans la base** s'il ne dit rien d'aucun des deux (un outil de dessin, par exemple). Dans le doute, c'est à celui qui l'a : ne rien remonter d'avance.
- Une règle du jeu (`simulation/`) qui lit l'image, le son ou la page.
- Du style de perso hors de `.perso-<nom>`.

## Pièges

- **Le constructeur de la base passe avant les champs du perso.** `Presence` et `Gestes` ne doivent jamais appeler, dans leur constructeur, une méthode qu'un perso récrit : ses champs n'existent pas encore.
- **Arriver, c'est réapparaître.** En entrant en jeu, un perso reçoit d'abord « retour », comme après R ou une chute dans le vide. Un effet range donc tout ce qu'il montre quand il le reçoit : c'est ce qui le garantit propre à l'arrivée. Les bras du premier ont manqué une fois, tant qu'il ne se servait pas d'une arme, parce que ses tentacules attendaient ce « retour » pour lui rendre ses bras.
- **`{ ...deBase(outils), gestes: … }` fabrique deux fois les gestes**, et les deux se disputent le corps. Écrire la liste des six parties, comme plus haut.
- **`new Pouvoirs()` à chaque entrée en jeu** : les pouvoirs, la présence et le HUD sont refaits quand il revient. Ne rien garder dans une variable hors des classes. Seuls ses réglages et son modèle durent toute la visite.
- **Un mouvement interrompu** reçoit `finir`, même quand on change de perso : y relâcher ce qu'il tenait (un adversaire, une scène).
- **Aucun `Math.random`** : `hasard(graine)`, dans `commun/maths.ts`.
- **Un adversaire garde son état d'un perso à l'autre** : il est à la partie. `adversaires.revenir()` le remet debout quand on change.

## Tests

| Fichier | Ce qu'il garantit |
| --- | --- |
| `tests/frontieres.test.ts` | personne ne va chercher ses affaires chez un autre |
| `tests/persos.test.ts` | chaque fiche tient debout : nom, touches, mouvements communs, squelette |
| `tests/page.test.ts` | la vraie page, avec chaque perso et le perso d'essai : son HUD, son aide, ses onglets et ses pouvoirs sont les siens, chacune de ses touches répond, celles des autres ne font rien, il arrive comme il réapparaît, et en changer ne laisse rien |
| `tests/course`, `saut`, `glisse`, `parkour`, `demi-tour`, `temps`, `salle-essai`, `quartier`, `camera` | la base, rejouée avec **chaque** perso (`pourChaquePerso`, dans `tests/robots.ts`) |
| `tests/premier/` | tout ce qui n'est qu'au premier, avec son robot |

Les tests d'un perso vont dans `tests/<nom>/`. Pour un robot qui le joue : `tests/premier/robots.ts` montre comment, en quelques lignes.

Quand un test de base échoue pour un seul perso, c'est qu'un de ses pouvoirs change la course ou les sauts. Si c'est voulu, la règle commune est mal écrite : la garder vraie pour tous, et tester la sienne dans `tests/<nom>/`.

## Avant de mettre en ligne

- [ ] Tout ce qui est à lui est dans son dossier, et sa fiche le dit.
- [ ] `npm run verifier` passe : types, tests, construction.
- [ ] Vu dans le jeu : lui, puis un autre, puis lui de nouveau. Rien ne reste à l'image ni dans la page.
- [ ] Les autres persos n'ont pas changé. Le premier est **validé par Théo** : ne plus y toucher sans qu'il le demande.
- [ ] Ses pouvoirs viennent de Théo. Un perso sans pouvoir n'a que la base, et c'est très bien : ne rien lui prêter en attendant.
- [ ] `PASSATION.md` dit ce qui est fait et la suite.
