import { angleCourt } from '../../commun/maths'
import type { Mannequin as Place } from '../../ville/elements'
import type { Jeu } from '../jeu'
import { garderLeFouet, type Prise } from './attraper'
import { type Coup, type Effet, SUITES } from './coups'
import { ENCHAINE, Enchainement } from './enchainement'
import { type Contre, sansContre, vaContrer } from './contre'
import { type Esquive, sansEsquive } from './esquive'
import { Finisher } from './finisher'
import { type Forme, Formes } from './formes'
import { type Garde, sansGarde } from './garde'
import { Mannequin } from './mannequin'
import { Menace } from './menace'
import { Ondes } from './ondes'
import { aDeLEncre, lacherLesFiges, type Traversee } from './traversee'

/** Un appui trop tôt attend la fin de ces mouvements. Dans un autre, il attend au plus ce temps-là, en secondes. */
const ATTENDENT = ['coup', 'lasso', 'écrasement', 'esquive', 'contre', 'encaisser', 'attraper']
/** Ceux où il frappe : son enchaînement continue. */
const EN_FRAPPANT = ['coup', 'lasso', 'écrasement']
const PATIENCE = 0.2
/** La touche de la garde et celle du coup, pressées à moins de ce temps l'une de l'autre : ensemble. En secondes. */
const ENSEMBLE = 0.1
/** Il vise depuis cette hauteur, et sa cible ne peut pas être plus haut ou plus bas que ça. */
const [TORSE, ECART_MAX] = [1, 5]
/** Un mannequin de travers compte comme plus loin : en mètres par radian. Celui qu'il frappe déjà, comme plus près. Celui qui est sans défense passe avant tous les autres. */
const [DE_TRAVERS, LE_MEME, SONNE] = [3, 3, 14]
/** Il pousse le manche ailleurs : ceux qui sont à plus que cet angle ne l'intéressent pas, sauf s'ils sont contre lui. */
const [AILLEURS, CONTRE_LUI] = [1.1, 1.6]
/** L'écart que deux mannequins gardent entre eux, en mètres. */
const ENTRE_EUX = 1.1
/** Un autre à cette distance de celui qu'il finit : le même coup les emporte ensemble. */
const AUTOUR = 1.9
/** Lancé au fouet, un mannequin emporte ceux qu'il touche à cette distance. Ils partent à cette vitesse, vers l'avant et vers le haut, et tout s'arrête un instant. */
const HEURTE = 0.9
const EMPORTE: Effet = { genre: 'projette', plie: true, pousse: 8.5, monte: 3.6 }
const ARRET = 0.08
/** Ceux d'un groupe ne se reforment, ou ne reviennent à leur place, que quand il est à cette distance d'elle : un groupe battu le reste tant qu'il est là. En mètres. */
const PARTI = 26
/** Chargé à fond, il peut encore retenir son coup : en tout, tant de fois le temps de charge. */
export const RETENU = 2.2

/** Les deux touches pour frapper : coups rapides, ou l'arme en main. */
export type Attaque = 'rapide' | 'arme'

/** Le coup en cours, et vers où il l'emmène. */
export interface Frappe {
  coup: Coup
  cible: Mannequin | null
  /** Sa direction. */
  dx: number
  dz: number
  /** La hauteur d'où il est parti, puis celle où il a touché. */
  y: number
  /** Là où son tentacule a accroché sa cible. */
  depuis: { x: number; y: number; z: number }
  /** À quelle distance de sa cible il doit être quand ça touche, en mètres. */
  distance: number
  /** Le temps qu'il met à l'atteindre, et où en est son geste, de 0 à 1. */
  approche: number
  /** Il n'avait pas encore frappé dans le vide depuis le sol : l'air le porte. */
  porte: boolean
  place: number
  touche: boolean
  /** Sa cible a paré, ou ce coup vient d'ouvrir sa garde : elle reste au sol. */
  pare: boolean
  arret: number
  /** Il retient un coup lourd, et combien il l'a chargé, touche gardée : à 1, à fond. */
  retenu: boolean
  charge: number
  /** Une rafale : combien de fois il a déjà retouché. */
  encore: number
  /** Il enchaîne : son geste part de la fin du précédent, sans repasser par sa garde. */
  lie: boolean
}

/** Un coup qui part. Ce qui n'est pas précisé commence à zéro. */
export const nouvelleFrappe = (choix: Partial<Frappe>): Frappe => ({
  ...{ coup: SUITES[0]![0]!, cible: null, dx: 0, dz: 1, y: 0, depuis: { x: 0, y: 0, z: 0 }, distance: 0, approche: 0, porte: false },
  ...{ place: 0, touche: false, pare: false, arret: 0, retenu: false, charge: 0, encore: 0, lie: false },
  ...choix,
})
/** Il n'a encore rien frappé. */
const sansFrappe = (): Frappe => nouvelleFrappe({ place: 1, touche: true })

/** Tout ce qui sert à se battre : les mannequins, le coup en cours, et celui qui vient après. */
export class Combat {
  readonly mannequins: readonly Mannequin[]
  frappe = sansFrappe()
  /** Celui qu'il tient au bout de son encre. */
  prise: Prise | null = null
  /** Combien de fois son fouet l'a lancé sur quelqu'un : à chaque fois un autre coup. */
  vols = 0
  /** Celui sur qui il va jeter sa prise. Il part tourné vers `depuis`, et finit `vers` lui, en radians. La prise est à cet angle et à cette distance de lui. */
  tour: { autre: Mannequin | null; depuis: number; vers: number; angle: number; loin: number } = { autre: null, depuis: 0, vers: 0, angle: 0, loin: 0 }
  /** Temps restant pendant lequel un appui compte encore, la touche pressée, et temps depuis cet appui. */
  demande = 0
  attaque: Attaque = 'rapide'
  depuisAppui = Infinity
  /** Temps depuis le dernier appui sur la touche du contre. Le nouveau dévie le coup, ou bien il se couvre. */
  private depuisContre = Infinity
  contrera = false
  seCouvre = false
  /** Il vient de dévier un coup, ou son fouet l'emporte : le sien est déjà choisi, et sur qui. */
  riposte: { coup: Coup; lui: Mannequin } | null = null
  /** La touche de la garde tenue avec celle du coup : il en veut un spécial. Et celui qu'il est en train de faire. */
  special = false
  traversee: Traversee | null = null
  readonly enchainement = new Enchainement()
  readonly formes = new Formes()
  /** Son esquive en cours, ou la dernière, et qui l'attaque. */
  esquive: Esquive = sansEsquive()
  /** Son contre en cours, ou le dernier. */
  contre: Contre = sansContre()
  /** Sa garde, ou la dernière. */
  garde: Garde = sansGarde()
  readonly menace = new Menace()
  /** Sa barre de finisher, et celui qu'il est en train de faire. */
  readonly finisher = new Finisher()
  /** Ce que ses coups lourds ont envoyé devant lui. */
  readonly ondes = new Ondes()
  /** Il a touché le sol ou quelqu'un depuis son dernier coup dans le vide. */
  repose = true

  constructor(places: readonly Place[] = []) {
    this.mannequins = places.map((place) => new Mannequin(place))
  }

  /** Ce avec quoi il frappe : ses poings, ou son arme. */
  get style(): Forme {
    return this.attaque === 'arme' ? this.formes.arme : 'normale'
  }

  /** La touche du dernier coup est encore enfoncée. */
  appuie({ ordres }: Jeu): boolean {
    return this.attaque === 'arme' ? ordres.armeGardee : ordres.frappeGardee
  }

  /** Coup rapide gardé au sol : celui qui l'envoie en l'air. Il ne part qu'une fois par appui. */
  veutLeSoulever(jeu: Jeu): boolean {
    return this.attaque === 'rapide' && jeu.corps.auSol && !this.frappe.coup.envole && this.gardeDepuis(jeu, jeu.reglages.combat.garde)
  }

  /** Coup d'arme gardé au sol : une fois le premier porté, le lourd. */
  veutAppuyerFort(jeu: Jeu): boolean {
    return this.attaque === 'arme' && jeu.corps.auSol && this.frappe.touche && this.frappe.arret <= 0 && this.gardeDepuis(jeu, jeu.reglages.combat.lourd)
  }

  /** Un appui gardé ne sert qu'une fois : `depuisAppui` devient alors infini. */
  private gardeDepuis(jeu: Jeu, temps: number): boolean {
    return this.appuie(jeu) && this.depuisAppui >= temps && this.depuisAppui < Infinity
  }

  /** Il charge son coup, touche gardée. Vrai tant qu'il le retient. `auMoins` : même lâché tout de suite, il le charge de tant. */
  charger(jeu: Jeu, dt: number, auMoins = 0): boolean {
    const { frappe } = this
    if ((!this.appuie(jeu) && frappe.charge >= auMoins) || frappe.charge >= RETENU) return false
    const avant = frappe.charge
    frappe.charge += dt / jeu.reglages.combat.charge
    if (avant < 1 && frappe.charge >= 1) jeu.signaler({ nom: 'chargé' })
    return true
  }

  demanderContre(jeu: Jeu): void {
    this.contrera = vaContrer(jeu, this.depuisContre)
    this.seCouvre = !this.contrera
    // Un coup arrive : se couvrir passe avant celui qu'il allait donner.
    if (this.menace.attaquant) this.demande = 0
    // L'autre touche est arrivée juste avant celle-ci : il voulait les deux.
    else if (this.depuisAppui < ENSEMBLE && this.demanderSpecial(jeu)) this.demande = PATIENCE
    this.depuisContre = 0
  }

  private demanderSpecial(jeu: Jeu): boolean {
    this.special = this.traversee === null && aDeLEncre(jeu)
    if (!this.special) jeu.signaler({ nom: 'à sec' })
    return this.special
  }

  /** Il passe à autre chose avant la fin : ceux qu'il a figés partent quand même. */
  finirLaTraversee(jeu: Jeu): void {
    if (this.traversee === null || this.traversee.enchaine) return
    lacherLesFiges(jeu)
    this.traversee = null
  }

  demander(jeu: Jeu, attaque: Attaque): void {
    // Pendant qu'il traverse le groupe, il garde ce qu'il a en main. Pendant un contre, sa garde est encore pressée : ce n'est qu'un coup.
    if (this.traversee === null) this.attaque = attaque
    this.special = false
    if ((jeu.ordres.contreGarde || this.depuisContre < ENSEMBLE) && this.traversee === null && jeu.mouvement !== 'contre') this.demanderSpecial(jeu)
    this.demande = PATIENCE
    this.depuisAppui = 0
  }

  revenir(): void {
    this.demande = 0
    this.attaque = 'rapide'
    this.depuisAppui = this.depuisContre = Infinity
    this.contrera = this.seCouvre = false
    this.formes.revenir()
    this.enchainement.revenir()
    this.riposte = null
    this.special = false
    this.traversee = null
    this.frappe = sansFrappe()
    this.prise = null
    this.vols = 0
    this.esquive = sansEsquive()
    this.contre = sansContre()
    this.garde = sansGarde()
    this.menace.revenir()
    this.finisher.revenir()
    this.ondes.revenir()
    for (const mannequin of this.mannequins) mannequin.revenir()
  }

  /** Il vient d'en achever un. `dernier` : c'était le dernier debout de son groupe. */
  achever(jeu: Jeu, lui: Mannequin, arret: number): void {
    const { x, y, z, depart: { groupe } } = lui
    this.finisher.gagner(jeu, 'acheve')
    jeu.signaler({ nom: 'coup de grâce', x, y: y + TORSE, z, arret, dernier: this.mannequins.every((autre) => autre.fini || autre.depart.groupe !== groupe) })
  }

  avancer(jeu: Jeu, dt: number): void {
    if (!ATTENDENT.includes(jeu.mouvement)) this.demande -= dt
    garderLeFouet(jeu, dt)
    this.depuisAppui += dt
    this.depuisContre += dt
    this.contrera = this.seCouvre = false
    const frappe = EN_FRAPPANT.includes(jeu.mouvement)
    this.enchainement.depuis = frappe ? 0 : this.enchainement.depuis + dt
    this.formes.avancer(jeu, frappe, dt)
    if (jeu.corps.auSol) this.repose = true
    const { retour } = jeu.reglages.combat
    const eveilles: Mannequin[] = []
    for (const mannequin of this.mannequins) {
      const { x: chezLuiX, z: chezLuiZ, groupe } = mannequin.depart
      const seul = groupe === undefined
      const parti = seul || Math.hypot(jeu.corps.x - chezLuiX, jeu.corps.z - chezLuiZ) > PARTI
      if (parti && !seul) {
        mannequin.rentrer()
        // Il est loin d'eux, et rien ne leur arrive : ils attendent sans rien calculer.
        if (mannequin.etat === 'garde') continue
      }
      eveilles.push(mannequin)
      if (mannequin.avancer(jeu.terrain, jeu.corps, jeu.ville.fond, parti ? retour : Infinity, dt)) {
        const { x, y, z, cap, etat, choc, seReleve } = mannequin
        jeu.signaler({ nom: 'mannequin écrasé', x, y, z, cap, mur: etat !== 'écrasé', choc, sonne: seReleve })
      }
      if (mannequin.ouvre) jeu.signaler({ nom: 'mannequin ouvert', x: mannequin.x, y: mannequin.y + TORSE, z: mannequin.z })
    }
    // Sa lame peut en ouvrir plusieurs au même instant : un seul coup de grâce.
    const ouvert = this.mannequins.find(({ ouvre }) => ouvre)
    if (ouvert) this.achever(jeu, ouvert, ouvert.arret)
    this.ondes.avancer(jeu, dt)
    this.bousculer(jeu)
    this.ecarter(eveilles)
    this.menace.avancer(jeu, dt)
  }

  /** Celui qu'il a lancé au fouet en renverse d'autres, qui en renversent d'autres. */
  private bousculer(jeu: Jeu): void {
    for (const lance of this.mannequins) {
      if (!lance.lance || lance.arret > 0) continue
      for (const autre of this.mannequins) {
        const [ex, ey, ez] = [autre.x - lance.x, autre.y - lance.y, autre.z - lance.z]
        const loin = Math.hypot(ex, ez)
        if (!autre.surSesPieds || loin > HEURTE || Math.abs(ey) > TORSE * 1.5) continue
        const [dx, dz] = loin > 0.01 ? [ex / loin, ez / loin] : [Math.sin(lance.cap), Math.cos(lance.cap)]
        autre.recevoir(EMPORTE, dx, dz, ARRET, 0)
        if (lance.jete) this.achever(jeu, autre, ARRET)
        lance.jete = false
        autre.lance = true
        lance.arret = ARRET
        lance.vx *= 0.5
        lance.vz *= 0.5
        jeu.signaler({ nom: 'mannequin heurté', x: autre.x - ex / 2, y: autre.y + TORSE, z: autre.z - ez / 2, dx, dz })
      }
    }
  }

  /** Deux mannequins debout ne se tiennent pas au même endroit : ils se poussent, chacun de la moitié. */
  private ecarter(debout: Mannequin[]): void {
    debout.forEach((un, n) => {
      for (const autre of debout.slice(n + 1)) {
        const [ex, ez] = [autre.x - un.x, autre.z - un.z]
        const loin = Math.hypot(ex, ez)
        if (loin >= ENTRE_EUX || loin < 0.01 || !un.surSesPieds || !autre.surSesPieds) continue
        const pousse = (0.12 * (ENTRE_EUX - loin)) / loin
        un.x -= ex * pousse
        un.z -= ez * pousse
        autre.x += ex * pousse
        autre.z += ez * pousse
      }
    })
  }

  /** Quelqu'un d'autre se tient tout près de celui-là. */
  entoure(cible: Mannequin): boolean {
    return this.mannequins.some((autre) => autre !== cible && autre.surSesPieds && Math.hypot(autre.x - cible.x, autre.y - cible.y, autre.z - cible.z) < AUTOUR)
  }

  /** Il y en a un autre que celui-là à portée d'un grand tour, de ce rayon. */
  autresAutour({ corps }: Jeu, cible: Mannequin, rayon: number): boolean {
    return this.mannequins.some((autre) => autre !== cible && autre.surSesPieds && Math.hypot(autre.x - corps.x, autre.z - corps.z) < rayon && Math.abs(autre.y - corps.y) < 1)
  }

  /** Le mannequin vers lequel il se jette : le plus proche, là où il pousse, sinon là où regarde le joueur. `portee` : jusqu'où, en mètres. */
  viser(jeu: Jeu, portee = jeu.reglages.combat.portee): Mannequin | null {
    const { corps, ordres } = jeu
    const pousse = ordres.force > 0.2
    const vers = pousse ? Math.atan2(ordres.x, ordres.z) : (ordres.regard ?? corps.cap)
    let choix: Mannequin | null = null
    let meilleure = Infinity
    for (const mannequin of this.mannequins) {
      if (!mannequin.debout) continue
      const [ex, ey, ez] = [mannequin.x - corps.x, mannequin.y - corps.y, mannequin.z - corps.z]
      const loin = Math.hypot(ex, ez)
      if (Math.hypot(ex, ey, ez) > portee || Math.abs(ey) > ECART_MAX) continue
      const angle = Math.abs(angleCourt(Math.atan2(ex, ez) - vers))
      if (pousse && angle > AILLEURS && loin > CONTRE_LUI) continue
      const meme = !pousse && mannequin === this.frappe.cible && this.enchainement.depuis < ENCHAINE
      const note = loin + angle * DE_TRAVERS - (mannequin.sansDefense ? SONNE : meme ? LE_MEME : 0)
      if (note >= meilleure || !libre(jeu, mannequin)) continue
      choix = mannequin
      meilleure = note
    }
    return choix
  }
}

/** Rien entre lui et ce mannequin. */
export function libre({ corps, terrain }: Jeu, { x, y, z }: Mannequin): boolean {
  const [ex, ey, ez] = [x - corps.x, y - corps.y, z - corps.z]
  const loin = Math.hypot(ex, ey, ez)
  return loin < 0.1 || terrain.rayon(corps.x, corps.y + TORSE, corps.z, ex / loin, ey / loin, ez / loin, loin) === null
}
