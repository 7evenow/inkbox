import CORRECTIONS_DES_SCENES from './cinematique/corrections.json'
import './interface/style.css'
import { CADRAGE_DE_JEU } from './affichage/camera'
import { MANNEQUIN } from './affichage/mannequin'
import { lireLesMouvements, Moule, mouvementsDeBase } from './affichage/moule'
import { EFFETS } from './affichage/heros/effets'
import { Nettete } from './affichage/nettete'
import { Perso } from './affichage/perso'
import type { Choix } from './affichage/presence'
import { Trace } from './affichage/trace'
import type { Role } from './cinematique/acteur'
import { lireLesGestesDuDuel } from './cinematique/duel/defi'
import { TOUCHE } from './cinematique/rendez-vous'
import { Commandes, type Demande } from './commandes/commandes'
import type { Touche } from './commandes/touches'
import { Accueil } from './interface/accueil'
import { ChoixDuPerso } from './interface/choix-du-perso'
import { trouver } from './interface/elements'
import { interrupteur } from './interface/interrupteur'
import { garder, garderLePerso, reprendre, reprendreLePerso } from './interface/memoire'
import { Panneau } from './interface/panneau'
import { Releve } from './interface/releve'
import { aideAuxEffets } from './interface/aide-aux-effets'
import { compteurDImages } from './interface/compteur'
import { Partie } from './partie'
import type { FicheDePerso } from './persos/contrat'
import { PERSOS, QUI, type Qui, RENDEZ_VOUS } from './persos/tous'
import { type Pret, Troupe } from './persos/troupe'
import { ENNEMI } from './ennemis/apparence'
import { CHAT } from './chat/apparence'
import { PNJ } from './pnj/apparence'
import { FICHES, reglagesDeDepart } from './reglages'
import { salleEssai } from './ville/salle-essai'

/** Au-delà, la page était en pause : on ne rattrape pas ce temps. */
const IMAGE_LA_PLUS_LONGUE = 0.1
/** Un téléphone dessine moins de pixels qu'un ordinateur. */
const PIXELS_MAX = { ordinateur: 4_500_000, telephone: 1_700_000 }

/** Sur un ordinateur, l'image n'a pas plus de points que ça en hauteur : au-delà, elle est agrandie à l'écran. */
const HAUTEUR_MAX = 1080

/** À l'accueil, le regard va et vient autour de lui : de combien, en radians, et à quelle allure. */
const BALANCE = { angle: 0.3, allure: 0.35 }
/** L'appui sur Échap qui a libéré la souris ne doit pas refermer le panneau qu'il vient d'ouvrir. */
const MEME_APPUI = 300

const tactile = matchMedia('(pointer: coarse)').matches
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
const accueil = new Accueil()
/** Ce qui referme la carte : sa touche, celle du menu, ou celle qui lâche prise. */
const FERMENT_LA_CARTE = ['carte', 'menu', 'glisse']

lancer().catch((erreur: unknown) => {
  console.error(erreur)
  accueil.echouer('Le jeu n’a pas pu se charger.')
})

async function lancer(): Promise<void> {
  const troupe = new Troupe()
  const base = { de: '', groupes: FICHES, valeurs: reglagesDeDepart() }
  const tiroirs = [base, ...Object.values(troupe.tiroirs)]
  reprendre(tiroirs)
  let voulu = reprendreLePerso(QUI)
  // Ceux de la bande tombent comme les mannequins, et les passants font les gestes de ceux qu'elle attrape : chacun a les mouvements de celui d'avant.
  const encre = mouvementsDeBase().then((communs) => Moule.entier(MANNEQUIN, communs))
  const bande = encre.then((communs) => Moule.entier(ENNEMI, communs))
  const [perso, mannequin, ennemi, pnj, chat] = await Promise.all([
    troupe.appeler(voulu),
    encre,
    bande,
    bande.then((communs) => Moule.entier(PNJ, communs)),
    Moule.lire(CHAT),
    // La fresque du décor est écrite avec cette police. Sans elle, une autre fera l'affaire.
    document.fonts.load('40px "Dela Gothic One"').catch(() => {}),
  ])

  const toile = trouver<HTMLCanvasElement>('#toile')
  const reglages = base.valeurs
  const partie = new Partie({ toile, page: trouver('#hud') }, salleEssai(), reglages, { perso, mannequin, ennemi, pnj, chat }, { legere: tactile, calme })
  const { camera, jeu, mesures, son, carte } = partie
  const trace = new Trace(partie.rendu.ouvrir())
  const releve = new Releve()
  const nettete = new Nettete(tactile ? Math.min(devicePixelRatio, 2) : Math.min(2, Math.max(1.5, devicePixelRatio)), tactile ? PIXELS_MAX.telephone : PIXELS_MAX.ordinateur, tactile ? 0.6 : 1)
  let enJeu = false

  const noms = Object.fromEntries(QUI.map((qui) => [qui, PERSOS[qui].nom])) as Record<Qui, string>
  const lequel = () => partie.perso.pret.qui
  const resumes = Object.fromEntries(QUI.map((qui) => [qui, (PERSOS[qui] as FicheDePerso).resume ?? ''])) as Record<Qui, string>
  const aLAccueil = new ChoixDuPerso(noms, lequel, choisir)
  const panneau = new Panneau(
    base,
    {
      perso: [new ChoixDuPerso(noms, lequel, choisir)],
      son: [interrupteur({ nom: 'Son [M]', lire: () => !son.muet, changer: (oui) => (son.muet = !oui) })],
    },
    {
      garder: () => garder(tiroirs),
      quandOuvert(ouvert) {
        // Un bouton cliqué ne doit pas garder Espace pour lui.
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
        commandes.libres = ouvert
        installer()
      },
    },
  )

  const commandes = new Commandes({ scene: toile, boutonSaut: trouver('#sauter'), boutonGlisse: trouver('#glisser'), manche: trouver('#manche') }, agir)
  trouver('#ouvrir').addEventListener('click', () => panneau.ouvrir())
  // Échap libère d'abord la souris, et certains navigateurs ne disent rien d'autre : c'est là que le panneau s'ouvre.
  let perdue = -Infinity
  commandes.quandPerdue = () => {
    // Une scène se regarde : elle ne s'interrompt que si on le demande.
    if (!enJeu || partie.scene) return
    perdue = performance.now()
    panneau.ouvrir()
  }

  /** Change de perso, à l'accueil comme en pleine course. Celui d'avant reste en jeu tant que le nouveau n'est pas prêt. */
  async function choisir(qui: Qui): Promise<void> {
    voulu = qui
    try {
      const pret = await troupe.appeler(qui)
      // On a pu en choisir encore un autre pendant qu'il se chargeait.
      if (voulu !== qui || partie.perso.pret === pret) return
      partie.incarner(pret)
      presenter()
    } catch (erreur) {
      console.error(erreur)
      if (voulu === qui) voulu = partie.perso.pret.qui
    }
  }

  /** Un perso vient d'entrer en jeu : ses touches, son aide et ses réglages remplacent ceux du précédent. */
  function presenter(): void {
    const { pret, touches, racine, presence } = partie.perso
    commandes.donner(touches, racine)
    accueil.montrerLesTouches(touches)
    aLAccueil.montrer()
    accueil.montrerLePerso(noms[pret.qui], resumes[pret.qui])
    panneau.donner(pret.fiche.nom, pret.reglages, presence.choix.map((choix) => interrupteur({ ...choix, nom: avecSaTouche(choix, touches) })))
    garderLePerso(pret.qui)
  }

  /** Pendant qu'on la regarde, la partie s'arrête et la souris est libre. */
  function montrerLaCarte(oui: boolean): void {
    carte!.montrer(oui)
    commandes.libres = oui
    son.mettreEnPause(oui)
    installer()
  }

  function agir(action: string): boolean {
    // Pendant une scène, rien n'arrive au jeu : la touche du menu la passe.
    if (partie.scene) {
      if (action === 'menu') {
        partie.scene.passer()
        commandes.oublier()
      } else if (action === 'son') son.muet = !son.muet
      else if (action === 'arreter' || action === 'pieds' || action === 'poings') partie.presserDansLaScene()
      return true
    }
    if (enJeu && !panneau.ouvert && !carte?.ouverte && faitParler(action) && partie.parler()) return true
    if (action === 'perso') {
      void choisir(QUI[(QUI.indexOf(voulu) + 1) % QUI.length]!)
      return true
    }
    if (!enJeu) return false
    if (carte?.ouverte) {
      // La partie attend : rien d'autre ne lui parvient.
      if (!FERMENT_LA_CARTE.includes(action)) return false
      montrerLaCarte(false)
      return true
    }
    if (action === 'carte') {
      if (!carte || panneau.ouvert) return false
      montrerLaCarte(true)
      return true
    }
    const choix = partie.perso.presence.choix.find((choix) => choix.action === action)
    if (choix) choix.changer(!choix.lire())
    else if (action === 'son') son.muet = !son.muet
    else if (action === 'retour') jeu.revenir()
    else if (action !== 'menu') return jeu.presser(action)
    else if (performance.now() - perdue > MEME_APPUI) panneau.basculer()
    panneau.relire()
    return true
  }

  /** La touche qu'on montre au-dessus de celui qui attend : la même sur la manette et au clavier, quel que soit ce qu'elle fait d'habitude. */
  function faitParler(action: string): boolean {
    return partie.perso.touches.some((touche) => touche.action === action && (touche.manette?.includes(TOUCHE.manette) || touche.clavier?.includes(TOUCHE.clavier)))
  }

  /** Met la page dans son état du moment, et place le perso au milieu de ce qui reste visible. */
  function installer(): void {
    const { classList, style } = document.documentElement
    const couvert = !enJeu ? accueil.colonne : panneau.ouvert ? panneau.racine : null
    const largeur = couvert?.offsetWidth ?? 0
    const hauteur = couvert?.offsetHeight ?? 0
    const enBas = largeur >= innerWidth
    const x = enBas ? 0 : largeur / 2 / innerWidth
    const y = enBas ? hauteur / 2 / innerHeight : 0
    classList.toggle('a-l-accueil', !enJeu)
    classList.toggle('en-jeu', enJeu && !panneau.ouvert && !carte?.ouverte)
    classList.toggle('regle', enJeu && panneau.ouvert)
    style.setProperty('--pris-droite', panneau.ouvert && !enBas ? `${largeur}px` : '0px')
    style.setProperty('--pris-bas', panneau.ouvert && enBas ? `${hauteur}px` : '0px')
    trouver('#ouvrir').setAttribute('aria-expanded', String(panneau.ouvert))
    if (enJeu) camera.cadrage = { ...CADRAGE_DE_JEU, x: -x, y }
    // À l'accueil, il se présente de face, vu d'un peu plus bas. En buste quand la place manque.
    else camera.cadrage = { tour: 0.55 - Math.PI, hausse: -0.2, x, ...(enBas ? { zoom: 0.4, y } : { zoom: 0.56, y: 0.1 }) }
  }

  let plafonnee = true
  function redimensionner(): void {
    plafonnee = reglages.dessin.finesse === 0
    nettete.hauteurMax = plafonnee && !tactile ? HAUTEUR_MAX : Infinity
    partie.redimensionner(innerWidth, innerHeight, nettete.pour(innerWidth, innerHeight))
    installer()
  }

  let avant = performance.now()
  let tempsAuMenu = 0
  const compter = compteurDImages()
  const aider = aideAuxEffets()
  function image(maintenant: number): void {
    requestAnimationFrame(image)
    compter(maintenant)
    const dtReel = (maintenant - avant) / 1000
    const dt = Math.min(Math.max(dtReel, 0), IMAGE_LA_PLUS_LONGUE)
    avant = maintenant

    if (!enJeu) accueil.lire(dt)
    const demande = commandes.lire(dt, reglages.camera.souris)
    if (carte?.ouverte) return carte.dessiner(partie.vue, dt)
    if (!enJeu) {
      Object.assign(demande, { x: 0, y: 0, gardees: new Set() } satisfies Partial<Demande>)
      // Il se balance devant nous sans jamais tourner le dos.
      if (!calme) {
        const avant = Math.sin(tempsAuMenu * BALANCE.allure)
        tempsAuMenu += dt
        camera.regarder((Math.sin(tempsAuMenu * BALANCE.allure) - avant) * BALANCE.angle, 0)
      }
    }
    partie.avancer(dt, demande)
    if (panneau.ouvert) {
      trace.montrer(mesures.dernier)
      releve.montrer(partie.vue.vitesse, mesures.dernier, dtReel)
    } else trace.montrer(null)
    aider(partie.temoins(), dt)
    // Changer de finesse efface l'image : toujours avant de dessiner.
    if (nettete.suivre(dtReel) || plafonnee !== (reglages.dessin.finesse === 0)) redimensionner()
    partie.dessiner()
  }

  // Pendant le développement, la partie se manipule aussi depuis la console du navigateur.
  if (import.meta.env.DEV) Object.assign(window, { inkbox: { partie, reglages, panneau, nettete, EFFETS } })

  addEventListener('resize', redimensionner)
  // Quand une manette parle, la page montre ses boutons, et plus les touches du clavier.
  addEventListener('gamepadconnected', () => document.documentElement.classList.add('a-la-manette'))
  redimensionner()
  partie.chauffer()
  presenter()
  requestAnimationFrame(image)

  // Celui qui attend à l'entrée de la ville : lui et ses gestes arrivent après, sans retarder le départ.
  Promise.all([troupe.appeler(RENDEZ_VOUS.attend), troupe.appeler(RENDEZ_VOUS.rejoint), lireLesMouvements(() => import('./cinematique/gestes.glb?inline'), CORRECTIONS_DES_SCENES)])
    .then(([attend, rejoint, gestes]) => partie.donnerRendezVous({ lui: role(attend), elle: role(rejoint) }, gestes))
    .catch((erreur: unknown) => console.error(erreur))
  // La scène du toit du parking : les mêmes, avec ce qu'ils y jouent en plus.
  Promise.all([troupe.appeler(RENDEZ_VOUS.attend), troupe.appeler(RENDEZ_VOUS.rejoint), lireLesGestesDuDuel()])
    .then(([attend, rejoint, gestes]) => {
      partie.donnerDuel({ lui: role(attend), elle: role(rejoint) }, gestes)
      // Après la scène, celui qui attendait devient le boss, et on joue celui qui le rejoint.
      const { boss } = attend.fiche as FicheDePerso
      if (boss) partie.donnerBoss(boss, attend.moule, () => choisir(RENDEZ_VOUS.rejoint))
    })
    .catch((erreur: unknown) => console.error(erreur))

  accueil.proposerLesPersos(aLAccueil.racine, resumes)
  accueil.quandChange = installer
  accueil.proposer(() => {
    enJeu = true
    // Le bouton qui a lancé la partie ne doit pas aussi faire sauter.
    commandes.oublier()
    camera.passerDerriere(partie.vue.cap)
    son.demarrer()
    commandes.libres = false
    installer()
  })
  // Les autres se chargent pendant qu'on lit l'accueil : en changer sera immédiat. S'il en manque un, le choisir réessaiera.
  for (const qui of QUI) troupe.appeler(qui).catch(() => {})
}

/** Un perso tel qu'une scène le reçoit. */
function role({ moule, fiche }: Pret): Role {
  return { moule, figurant: (prepare) => (fiche as FicheDePerso).figurant?.(prepare) ?? { corps: new Perso(prepare) } }
}

/** Le nom d'un choix, suivi de la touche du clavier qui le change aussi, s'il en a une. */
function avecSaTouche({ nom, action }: Choix, touches: readonly Touche[]): string {
  const touche = touches.find((touche) => action !== undefined && touche.action === action)
  return [nom, touche?.aide?.clavier?.[0]].filter(Boolean).join(' ')
}
