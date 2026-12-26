import './interface/style.css'
import { CADRAGE_DE_JEU } from './affichage/camera'
import { Nettete } from './affichage/nettete'
import { Perso, type Qui } from './affichage/perso'
import { Trace } from './affichage/trace'
import { type Action, Commandes } from './commandes/commandes'
import { Accueil } from './interface/accueil'
import { trouver } from './interface/elements'
import { garderLePerso, reprendre, reprendreLePerso } from './interface/memoire'
import { Panneau } from './interface/panneau'
import { Releve } from './interface/releve'
import { Partie } from './partie'
import { Barre } from './persos/premier/interface/barre'
import { Reserve } from './persos/premier/interface/reserve'
import { Visee } from './persos/premier/interface/visee'
import { reglagesDeDepart } from './reglages'
import { salleEssai } from './ville/salle-essai'

/** Au-delà, la page était en pause : on ne rattrape pas ce temps. */
const IMAGE_LA_PLUS_LONGUE = 0.1
/** Un téléphone dessine moins de pixels qu'un ordinateur. */
const PIXELS_MAX = { ordinateur: 3_700_000, telephone: 1_700_000 }

/** L'appui sur Échap qui a libéré la souris ne doit pas refermer le panneau qu'il vient d'ouvrir. */
const MEME_APPUI = 300

/** Là où flotte sa réserve d'encre, en mètres : à côté de lui, et au-dessus de ses pieds. */
const [A_COTE, POITRINE] = [0.62, 1.15]

const tactile = matchMedia('(pointer: coarse)').matches
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches
const accueil = new Accueil()

lancer().catch((erreur: unknown) => {
  console.error(erreur)
  accueil.echouer('Le jeu n’a pas pu se charger.')
})

async function lancer(): Promise<void> {
  const reglages = reglagesDeDepart()
  reprendre(reglages)
  const [perso] = await Promise.all([
    Perso.charger(),
    // La fresque du décor est écrite avec cette police. Sans elle, une autre fera l'affaire.
    document.fonts.load('40px "Dela Gothic One"').catch(() => {}),
  ])

  const toile = trouver<HTMLCanvasElement>('#toile')
  const partie = new Partie(toile, salleEssai(), perso, reglages, { legere: tactile })
  const { camera, jeu, mesures, son, vue } = partie
  partie.grace.calme = calme
  const trace = new Trace(partie.rendu)
  const releve = new Releve()
  const reserve = new Reserve()
  const visee = new Visee()
  const barre = new Barre()
  partie.quandArrive = (evenement) => {
    const { nom } = evenement
    if (nom === 'à sec') reserve.refuser()
    if (nom === 'fouet' && evenement.genre === 'pas prête') visee.refuser()
    if (nom === 'propulsion') visee.eclater()
    if (nom === 'finisher prêt') barre.annoncer()
    if (nom === 'finisher refusé') barre.refuser()
  }
  const nettete = new Nettete(Math.min(devicePixelRatio, 2), tactile ? PIXELS_MAX.telephone : PIXELS_MAX.ordinateur)
  let enJeu = false

  const panneau = new Panneau(
    reglages,
    [
      { groupe: 'perso', nom: 'Nouveau perso', touche: 'P', lire: () => perso.tenue.qui === 'deuxieme', changer: (nouveau) => choisir(nouveau ? 'deuxieme' : 'premier') },
      { groupe: 'perso', nom: 'Transformé', lire: () => perso.tenue.noir, changer: (noir) => perso.habiller({ noir }) },
      { groupe: 'perso', nom: 'Capuche', touche: 'H', lire: () => perso.tenue.capuche, changer: (capuche) => perso.habiller({ capuche }) },
      { groupe: 'son', nom: 'Son', touche: 'M', lire: () => !son.muet, changer: (oui) => (son.muet = !oui) },
    ],
    (ouvert) => {
      // Un bouton cliqué ne doit pas garder Espace pour lui.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
      commandes.libres = ouvert
      installer()
    },
  )

  const commandes = new Commandes(
    { scene: toile, boutonSaut: trouver('#sauter'), boutonGlisse: trouver('#glisser'), boutonDash: trouver('#dasher'), boutonFouet: trouver('#fouetter'), boutonEncre: trouver('#encrer'), boutonRail: trouver('#railler'), boutonFrappe: trouver('#frapper'), boutonArme: trouver('#armer'), boutonChanger: trouver('#changer'), boutonContre: trouver('#contrer'), manche: trouver('#manche') },
    agir,
  )
  trouver('#ouvrir').addEventListener('click', () => panneau.ouvrir())
  // Échap libère d'abord la souris, et certains navigateurs ne disent rien d'autre : c'est là que le panneau s'ouvre.
  let perdue = -Infinity
  commandes.quandPerdue = () => {
    if (!enJeu) return
    perdue = performance.now()
    panneau.ouvrir()
  }

  /** Change de perso, à l'accueil comme en pleine course. */
  function choisir(qui: Qui): void {
    perso.habiller({ qui })
    accueil.montrerLePerso(qui)
    garderLePerso(qui)
  }

  function agir(action: Action): boolean {
    if (action === 'perso') {
      choisir(perso.tenue.qui === 'premier' ? 'deuxieme' : 'premier')
      panneau.relire()
      return true
    }
    if (!enJeu) return false
    switch (action) {
      case 'saut':
        jeu.presser('saut')
        break
      case 'glisse':
        jeu.presser('glisse')
        break
      case 'dash':
        jeu.presser('dash')
        break
      case 'fouet':
        jeu.presser('fouet')
        break
      case 'frappe':
        jeu.presser('frappe')
        break
      case 'arme':
        jeu.presser('arme')
        break
      case 'contre':
        jeu.presser('contre')
        break
      case 'finisher':
        return jeu.presser('finisher')
      case 'changer':
        jeu.presser('changer')
        break
      case 'rail':
        jeu.presser('rail')
        break
      // Seul le garder compte : voir `Demande`.
      case 'encre':
        break
      case 'retour':
        jeu.revenir()
        break
      case 'capuche':
        perso.habiller({ capuche: !perso.tenue.capuche })
        panneau.relire()
        break
      case 'son':
        son.muet = !son.muet
        panneau.relire()
        break
      case 'menu':
        if (performance.now() - perdue > MEME_APPUI) panneau.basculer()
    }
    return true
  }

  /** Met la page dans son état du moment, et place le perso au milieu de ce qui reste visible. */
  function installer(): void {
    const { classList, style } = document.documentElement
    const couvert = !enJeu ? accueil.racine : panneau.ouvert ? panneau.racine : null
    const largeur = couvert?.offsetWidth ?? 0
    const hauteur = couvert?.offsetHeight ?? 0
    const enBas = largeur >= innerWidth
    const x = enBas ? 0 : largeur / 2 / innerWidth
    const y = enBas ? hauteur / 2 / innerHeight : 0
    classList.toggle('a-l-accueil', !enJeu)
    classList.toggle('en-jeu', enJeu && !panneau.ouvert)
    classList.toggle('regle', enJeu && panneau.ouvert)
    style.setProperty('--pris-droite', panneau.ouvert && !enBas ? `${largeur}px` : '0px')
    style.setProperty('--pris-bas', panneau.ouvert && enBas ? `${hauteur}px` : '0px')
    trouver('#ouvrir').setAttribute('aria-expanded', String(panneau.ouvert))
    if (enJeu) camera.cadrage = { ...CADRAGE_DE_JEU, x: -x, y }
    // À l'accueil, il se présente de face, vu d'un peu plus bas. En buste quand la place manque.
    else camera.cadrage = { tour: 0.55 - Math.PI, hausse: -0.2, x, ...(enBas ? { zoom: 0.4, y } : { zoom: 0.56, y: 0.1 }) }
  }

  function redimensionner(): void {
    partie.redimensionner(innerWidth, innerHeight, nettete.pour(innerWidth, innerHeight))
    installer()
  }

  let avant = performance.now()
  function image(maintenant: number): void {
    requestAnimationFrame(image)
    const dtReel = (maintenant - avant) / 1000
    const dt = Math.min(Math.max(dtReel, 0), IMAGE_LA_PLUS_LONGUE)
    avant = maintenant

    const demande = commandes.lire(dt, reglages.camera.souris)
    if (!enJeu) {
      Object.assign(demande, { x: 0, y: 0, sautGarde: false, glisseGarde: false, fouetGarde: false, encreGardee: false, railGarde: false, frappeGardee: false, armeGardee: false, contreGarde: false })
      if (!calme) camera.regarder(dt * 0.12, 0)
    }
    partie.avancer(dt, demande)
    // La réserve d'encre flotte à sa droite, à hauteur de poitrine.
    const { lacet } = camera
    const place = camera.situer(vue.x - Math.cos(lacet) * A_COTE, vue.y + POITRINE, vue.z + Math.sin(lacet) * A_COTE)
    reserve.montrer(jeu.pouvoirs.encre.gouttes, jeu.pouvoirs.reglages.pouvoirs.gouttes, place && { x: place.x * innerWidth, y: place.y * innerHeight }, dt)
    barre.montrer(jeu.pouvoirs.combat.finisher.barre, dt)
    // La marque sur le mannequin ou le bord qu'attraperait le fouet, ou sur celui où il l'emmène.
    const { fouet } = vue
    const tend = jeu.mouvement === 'fouet'
    const vole = jeu.mouvement === 'catapulte'
    const { enAvance, enRetard } = jeu.pouvoirs.reglages.grappins
    const arrive = !tend && !vole && jeu.pouvoirs.depuisRebord < enRetard
    const but = tend || vole || arrive ? fouet : vue.vise
    const ou = but && camera.situer(but.x, but.y, but.z)
    const reste = arrive ? 0 : vole ? fouet.reste : null
    visee.montrer(ou && { x: ou.x * innerWidth, y: ou.y * innerHeight }, reste, enAvance, tend ? fouet.charge : 0, vole && fouet.pret, tend || vole || arrive ? 1 : vue.reforme)
    if (panneau.ouvert) {
      trace.montrer(mesures.dernier)
      releve.montrer(vue.vitesse, mesures.dernier, dtReel)
    } else trace.montrer(null)
    // Changer de finesse efface l'image : toujours avant de dessiner.
    if (nettete.suivre(dtReel)) redimensionner()
    partie.dessiner()
  }

  // Pendant le développement, la partie se manipule aussi depuis la console du navigateur.
  if (import.meta.env.DEV) Object.assign(window, { inkbox: { partie, reglages, panneau, nettete } })

  addEventListener('resize', redimensionner)
  redimensionner()
  requestAnimationFrame(image)

  choisir(reprendreLePerso())
  panneau.relire()
  accueil.proposerLesPersos((qui) => {
    choisir(qui)
    panneau.relire()
  })
  accueil.proposer(() => {
    enJeu = true
    camera.passerDerriere(vue.cap)
    son.demarrer()
    commandes.libres = false
    installer()
  })
}
