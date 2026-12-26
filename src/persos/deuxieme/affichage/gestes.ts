import * as THREE from 'three'
import { Calque, cote } from '../../../affichage/animations'
import { Gestes } from '../../../affichage/gestes'
import type { Perso } from '../../../affichage/perso'
import { angleCourt, borner, hasard, lisser, melanger, palier } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import type { Evenement } from '../simulation/evenements'
import { SUR_LES_MAINS } from '../simulation/rebond'
import { CorpsSouple } from './corps-souple'
import { LES_FIGURES, Repertoire } from './figures'
import type { VueDuDeuxieme } from './vue'

/** Sa charge, et le tour complet qu'elle y glisse de temps en temps, lancé d'une main ou de l'autre. */
const CHARGES = ['Charge', 'Charge vrille', cote('Charge vrille', true)] as const
const SIENNES = [...LES_FIGURES, ...CHARGES, 'Pied au mur', cote('Pied au mur', true), 'Charge murale', 'Portee', 'Retombe', 'Vol']
/**
 * Les moments d'une figure, de 0 à 1. Jusqu'au premier, l'explosion la frappe et la tient. Elle est jetée jusqu'au deuxième, à partir du troisième elle cherche le bord.
 * Ces deux bouts-là durent toujours ce temps-là, en secondes : un vol plus long n'étire que le milieu.
 */
const [FRAPPEE, JETEE, CHERCHE] = [0.08, 0.2, 0.82]
const [SE_JETTE, SE_POSE] = [0.1, 0.17]
/** Une autre explosion la relance en chemin : elle en est là de sa figure, et la suivante la prend. */
const COUPEE = 0.56
/** Ceux d'un rebond : ses mains touchent le bord, l'explosion la frappe, et elle en part. Elle plonge vers lui pendant ce temps-là, en secondes, et ses mains le tiennent un peu avant d'y être. */
const [MAINS_POSEES, BAM, REPART] = [0.2, 0.33, 0.36]
const [PLONGE, ATTRAPE] = [0.2, 0.045]
/** Espace est tombé un peu tard : elle y est déjà, et bascule d'ici sur ses mains. */
const EN_RETARD = 0.08
/** Sur le bord, ses mains se posent à cette distance devant elle, et de chaque côté. En mètres. */
const [DEVANT_ELLE, DE_COTE] = [0.46, 0.2]
/** Une explosion la prend d'un coup : le geste d'avant s'efface en ce temps-là, en secondes. Un geste qui en suit un autre met plus longtemps. */
const [CLAQUE, ENCHAINE] = [0.05, 0.13]
/** Un peu avant le sol, elle laisse son geste pour tendre les jambes. Elle finit sa figure avant, au pire à cette vitesse, en figures par seconde. Un toit qui surgit lui laisse moins que ça : elle y renonce. */
const [VA_TOUCHER, AU_PIRE] = [0.12, 3]
/** Sa figure finie, elle plane sur son élan, puis retombe dès qu'elle descend plus vite que ça, en m/s. */
const DESCEND = 3
/** S'il lui reste au moins ce temps-là en l'air, en secondes, elle enchaîne sur une autre figure, un peu avant la fin de la sienne : elle ne se pose jamais dans le vide. */
const [DU_CIEL, ENCHAINE_DES] = [0.75, 0.86]
/** Entre deux gestes sans explosion, elle passe de l'un à l'autre en ce temps-là, en secondes. */
const PLANE = 0.2
/** La figure de son second saut est presque finie après ce temps, en secondes : son élan l'emporte dans la suite. */
const FIGURE_FINIE = 0.36
/** Les mouvements où son geste d'explosion continue. */
const EN_L_AIR = ['propulsion', 'vers un bord', 'rebond', 'arc', 'super saut', 'envol', 'chute']
/** Ceux où elle court, ou file, au bout de ses explosions. */
const EN_CHARGE = ['charge', 'charge murale']
/** Ceux où elle entre d'un geste vif, en gardant l'élan du précédent. */
const FILE = [...EN_CHARGE, 'vol']
/** Entre deux tours complets, au moins autant d'explosions, et au plus le double. */
const AVANT_UN_TOUR = 6
/** Face au mur, elle s'en écarte un peu : ses genoux ont besoin de place. Plus encore quand elle y pose le pied. Le long, elle penche vers le vide, en radians. */
const [ECART, ECART_DU_PIED, PENCHE] = [0.42, 0.32, 0.55]
/** En charge, elle se couche dans les virages : tant par radian par seconde, et au plus tant, en radians. */
const [SE_COUCHE, COUCHEE] = [0.13, 0.5]
/** Une explosion peut la tourner d'un coup vers ailleurs, d'au moins cet angle en une image, en radians : son corps suit très vite, mais sans sauter. */
const [RETOURNEE, SE_TOURNE] = [0.4, 24]
/** En vol, elle se penche vers là où elle va : tant par m/s, et au plus tant, en radians. */
const [EN_AVANT, AU_PLUS] = [0.042, 0.55]
const DU_BRAS = /^(epaule|bras|avantbras|main|doigts|bouts|pouce)/

/** Elle monte ou descend, face au mur. Sinon, elle file le long. */
const faceAuMur = ({ appui }: VueDuDeuxieme): boolean => Math.abs(Math.cos(appui.angle)) > 0.6

/** Ce qu'une explosion lui fait faire, et où elle en est, de 0 à 1. */
interface Elan {
  readonly nom: string
  place: number
  /** Une main claque encore en route : à quel moment, et laquelle. */
  claque: readonly [place: number, main: number] | null
  /** Une figure sans explosion, sur son élan. */
  readonly suite: boolean
}

/** Ses gestes : ceux de tout le monde, et ceux où ses explosions la jettent. */
export class GestesDuDeuxieme extends Gestes {
  /** Une main vient de claquer en plein vol : 1 la gauche, -1 la droite, 0 aucune. */
  claque: -1 | 0 | 1 = 0
  private readonly armer: Calque
  private readonly souple: CorpsSouple
  private readonly repertoire = new Repertoire()
  private elan: Elan | null = null
  /** Elle rebondit, ou plonge déjà vers le bord les mains devant. Le temps qu'il lui restait en commençant. */
  private plongeon: number | null = null
  /** Où elle en était quand ses mains ont touché le bord. */
  private posee = MAINS_POSEES
  /** Là où ses mains se posent, et de quel côté elle passe par-dessus elles. */
  private readonly prise = { x: 0, y: 0, z: 0, dx: 0, dz: 1 }
  /** En charge : la dernière main était la droite, combien d'explosions avant son prochain tour, combien il en reste à celui-ci, et de quel côté. */
  private droite = false
  private coups = AVANT_UN_TOUR
  private vrille: number | null = null
  private sens: 1 | 2 = 1
  private readonly tirage = hasard(61)
  private arme = 0
  /** Une explosion l'a envoyée en l'air : tant qu'elle y est, ses jambes ne courent pas. */
  private lancee = false
  private filait = false
  /** De combien elle s'écarte du mur, de combien elle monte ou descend à hauteur de ses mains, en mètres, et de combien elle se couche sur le côté, en radians. */
  private face = 0
  private hisse = 0
  private roule = 0
  /** Une explosion la retourne d'un coup : de combien elle regarde encore ailleurs, en radians. */
  private pivot = 0
  private capAvant = 0
  private penche = 0
  /** De 0 à 1 : à quel point tout son corps vit autour de sa pose. Et sa vitesse à l'image d'avant. */
  private vit = 0
  private readonly allure = new THREE.Vector3()

  constructor(perso: Perso) {
    super(perso, SIENNES)
    this.armer = new Calque(perso, 'Se charge', (os) => DU_BRAS.test(os))
    this.souple = new CorpsSouple(perso)
  }

  override reagir(evenement: Evenement, vue: VueDuDeuxieme): void {
    super.reagir(evenement, vue)
    if (evenement.nom === 'retour') {
      this.elan = this.plongeon = null
      this.lancee = this.filait = false
      this.arme = this.face = this.hisse = this.pivot = this.roule = this.penche = this.vit = 0
      this.souple.oublier()
    }
    if (evenement.nom === 'second saut' || evenement.nom === 'saut') this.elan = null
    if (evenement.nom !== 'explosion') return
    const { genre, dy, tour } = evenement
    if (genre === 'super saut') this.prendre(this.repertoire.decoller())
    else if (genre === 'propulsion' || genre === 'relance' || genre === 'bout') {
      const { nom, claque } = this.repertoire.prendre(dy, vue.duree ?? 1, tour)
      this.prendre(nom, claque)
      this.vitesseTasse += 1.6
    } else if (genre === 'rebond') {
      if (this.elan) this.elan.place = Math.max(this.elan.place, BAM)
      this.vitesseTasse -= 2.4
    } else if (genre === 'départ') this.vitesseTasse -= 0.7
  }

  private prendre(nom: string, claque: Elan['claque'] = null, place = 0, fondu = CLAQUE, suite = false): void {
    this.elan = { nom, place, claque, suite }
    this.plongeon = null
    this.animations.couper(fondu)
  }

  /** Plus rien ne la pousse, mais il lui reste du ciel : elle tourne encore une fois, sur son élan. */
  private enchainer(): void {
    this.prendre(this.repertoire.suivre(), null, 0, PLANE, true)
  }

  protected override choisir(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    const { mouvement } = vue
    this.claque = 0
    const file = FILE.includes(mouvement)
    const enLAir = !vue.auSol && EN_L_AIR.includes(mouvement)
    this.lancee = !vue.auSol && (this.elan !== null || file || (this.lancee && enLAir))
    this.rebondir(vue)
    if (file && !this.filait) this.animations.couper(ENCHAINE)
    // Sa charge ou son vol s'arrête en plein ciel : elle en sort par une figure.
    else if (this.filait && enLAir && !this.elan && vue.avantLeSol - VA_TOUCHER > DU_CIEL) this.enchainer()
    this.filait = file
    if (this.elan) {
      const reste = vue.avantLeSol - VA_TOUCHER
      const libre = vue.reste === null && vue.frappe === null && this.plongeon === null
      const arretee = this.enParkour || !enLAir || reste < 0 || (libre && 1 - this.elan.place > AU_PIRE * reste)
      if (!arretee && this.elan.place >= ENCHAINE_DES && !this.elan.suite && libre && reste > DU_CIEL) this.enchainer()
      if (!arretee && this.elan.place < 1) {
        this.continuer(this.elan, vue, dt)
        return
      }
      // Coupée en pleine figure, elle en garde l'élan : elle ne s'arrête pas la tête en bas.
      if (this.elan.place < 1) this.animations.couper(ENCHAINE)
      this.elan = this.plongeon = null
    }
    if (vue.appuyee !== null) this.faire(cote('Pied au mur', vue.main > 0), vue.appuyee)
    else if (mouvement === 'charge') this.charger(vue)
    else if (mouvement === 'charge murale') this.faire(faceAuMur(vue) ? 'Charge murale' : 'Charge', dUneMain(vue))
    else if (mouvement === 'vol') this.tenir('Vol', 0.6, dt)
    else if (this.lancee && !this.enParkour && enLAir && vue.avantLeSol > VA_TOUCHER) this.tenir(vue.vy > -DESCEND ? 'Portee' : 'Retombe', 0.6, dt)
    else {
      if (this.depuisFigure > FIGURE_FINIE && this.depuisFigure < Infinity) {
        this.depuisFigure = Infinity
        this.animations.couper(ENCHAINE)
      }
      super.choisir(vue, reglages, dt)
    }
  }

  /** Une explosion d'une main, puis de l'autre. Toutes les quelques-unes, elle fait un tour complet entre les deux. */
  private charger(vue: VueDuDeuxieme): void {
    const place = dUneMain(vue)
    const droite = vue.main < 0
    if (droite !== this.droite) {
      this.droite = droite
      this.coups--
      if (this.vrille !== null && --this.vrille <= 0) this.vrille = null
      if (this.vrille === null && this.coups <= 0) {
        this.vrille = 2
        this.sens = droite ? 1 : 2
        this.coups = AVANT_UN_TOUR + Math.floor(this.tirage() * AVANT_UN_TOUR)
      }
    }
    if (this.vrille === null) this.faire('Charge', place)
    else this.faire(CHARGES[this.sens], this.sens === 1 ? place : (place + 0.5) % 1)
  }

  /** Espace est tombé au bon moment : elle quitte sa figure, et plonge vers le bord les mains devant. Un peu tard, elle s'y retrouve d'un coup. */
  private rebondir(vue: VueDuDeuxieme): void {
    if (this.plongeon !== null) {
      if (vue.mouvement !== 'vers un bord' && vue.mouvement !== 'rebond') this.plongeon = null
      return
    }
    const plonge = vue.mouvement === 'vers un bord' && vue.retenu && vue.reste !== null && vue.reste < PLONGE
    if (!plonge && vue.mouvement !== 'rebond') return
    this.prendre(this.repertoire.rebondir(), null, plonge ? 0 : EN_RETARD, plonge ? ENCHAINE : CLAQUE)
    this.plongeon = plonge ? Math.max(0.02, vue.reste!) : 0
    this.posee = plonge ? 0 : EN_RETARD
  }

  /** Où elle en est de son geste. */
  private continuer(elan: Elan, vue: VueDuDeuxieme, dt: number): void {
    const avant = elan.place
    const { duree } = this.piste(elan.nom)
    if (this.plongeon !== null) {
      elan.place = this.surLesMains(vue, this.plongeon)
    } else if (vue.frappe !== null) {
      elan.place = vue.mouvement === 'arc' ? melanger(BAM, REPART, vue.frappe) : FRAPPEE * vue.frappe
    } else if (vue.mouvement === 'vers un bord' && vue.reste !== null && vue.duree !== null) {
      elan.place = Math.max(avant, enVol(vue.duree - vue.reste, vue.duree, vue.relance))
    } else {
      // Rien ne l'attend : elle y met son temps, mais elle a toujours fini avant de toucher le sol.
      const reste = Math.max(0.02, vue.avantLeSol - VA_TOUCHER)
      elan.place = Math.min(1, avant + dt * borner((1 - avant) / reste, 1 / duree, AU_PIRE))
    }
    if (elan.claque && avant < elan.claque[0] && elan.place >= elan.claque[0]) this.claque = elan.claque[1] > 0 ? 1 : -1
    this.faire(elan.nom, elan.place)
  }

  /** Elle plonge, puis ses mains tiennent le bord et son corps passe par-dessus. */
  private surLesMains(vue: VueDuDeuxieme, debut: number): number {
    const { prise } = this
    const surLeBord = vue.mouvement === 'rebond'
    const reste = surLeBord ? 0 : (vue.reste ?? 0)
    if (!surLeBord) this.posee = MAINS_POSEES * (1 - reste / debut)
    const place = surLeBord ? melanger(this.posee, BAM, Math.min(1, vue.depuisDebut / SUR_LES_MAINS)) : this.posee
    if (!surLeBord || vue.depuisDebut < ATTRAPE) {
      const allure = Math.hypot(vue.vx, vue.vz)
      const [dx, dz] = allure > 1 ? [vue.vx / allure, vue.vz / allure] : [Math.sin(vue.cap), Math.cos(vue.cap)]
      const loin = DEVANT_ELLE + reste * allure
      const bord = vue.vise ?? vue.bordTouche
      Object.assign(prise, { x: vue.x + dx * loin, y: bord?.piedsY ?? vue.y, z: vue.z + dz * loin, dx, dz })
      if (bord && bord.genre !== 'bord') Object.assign(prise, { x: bord.x, y: bord.y, z: bord.z })
    }
    this.hisse = (prise.y - vue.y) * palier(0, MAINS_POSEES, place)
    if (surLeBord || reste < ATTRAPE) {
      this.mains.tenir('G', prise.x + prise.dz * DE_COTE, prise.y, prise.z - prise.dx * DE_COTE)
      this.mains.tenir('D', prise.x - prise.dz * DE_COTE, prise.y, prise.z + prise.dx * DE_COTE)
    }
    return place
  }

  protected override fondu(vue: VueDuDeuxieme, reglages: Reglages): number {
    if (vue.mouvement === 'charge' || vue.mouvement === 'charge murale') return 0.08
    return this.lancee ? PLANE : super.fondu(vue, reglages)
  }

  protected override estTenu(vue: VueDuDeuxieme): boolean {
    return super.estTenu(vue) || vue.mouvement === 'charge murale'
  }

  /** Quand elle arme son saut, son corps reste ferme : la force se voit dans ses mains. */
  protected override trembler(): number {
    return 0
  }

  /** Elle arme son super saut : les bras derrière elle, par-dessus sa course. Et ce que ses explosions jettent en avant laisse le reste de son corps derrière. */
  protected override completer(vue: VueDuDeuxieme, dt: number): void {
    this.arme = lisser(this.arme, vue.auSol ? palier(0.12, 0.45, vue.arme) : 0, 16, dt)
    if (this.arme > 0.01) this.armer.poser(1, this.arme * 0.92)
    const vit = this.elan !== null || this.lancee || EN_CHARGE.includes(vue.mouvement) || vue.mouvement === 'vol'
    this.vit = lisser(this.vit, vit ? 1 : 0, vit ? 40 : 9, dt)
    const { allure } = this
    // Tant que l'explosion la tient, sa vitesse ne veut rien dire.
    const tenue = vue.frappe !== null || vue.mouvement === 'rebond'
    const [vx, vy, vz] = tenue ? allure.toArray() : [vue.vx, vue.vy, vue.vz]
    this.souple.avancer(this.vit, vx - allure.x, vy - allure.y, vz - allure.z, vx, vy, vz, dt)
    allure.set(vx, vy, vz)
  }

  protected override basculer(vue: VueDuDeuxieme, dt: number): void {
    const { nx, nz } = vue.appui
    const auMur = vue.mouvement === 'charge murale'
    this.face = lisser(this.face, vue.appuyee !== null ? ECART_DU_PIED : auMur && faceAuMur(vue) ? ECART : 0, 20, dt)
    if (this.plongeon === null || vue.mouvement === 'arc') this.hisse = lisser(this.hisse, 0, 12, dt)
    const deQuelCote = Math.sign(nx * Math.cos(vue.cap) - nz * Math.sin(vue.cap))
    const saute = angleCourt(vue.cap - this.capAvant)
    this.capAvant = vue.cap
    const retournee = Math.abs(saute) > RETOURNEE
    this.pivot = retournee ? angleCourt(this.pivot - saute) : lisser(this.pivot, 0, SE_TOURNE, dt)
    const tourne = dt > 0 && !retournee ? saute / dt : 0
    const vire = vue.mouvement === 'charge' ? -borner(tourne * SE_COUCHE, -COUCHEE, COUCHEE) : 0
    this.roule = lisser(this.roule, auMur && !faceAuMur(vue) ? -PENCHE * deQuelCote : vire, 11, dt)
    this.penche = lisser(this.penche, vue.mouvement === 'vol' ? Math.min(AU_PLUS, vue.vitesse * EN_AVANT) : 0, 7, dt)
    super.basculer(vue, dt)
    this.bascule.position.z -= this.face
    this.bascule.position.y += this.hisse
  }

  protected override coucher(tour: THREE.Quaternion): void {
    if (Math.abs(this.pivot) > 1e-3) tour.premultiply(TOUR.setFromAxisAngle(HAUT, this.pivot))
    if (Math.abs(this.roule) > 1e-3) tour.multiply(TOUR.setFromAxisAngle(DEVANT, this.roule))
    if (this.penche > 1e-3) tour.multiply(TOUR.setFromAxisAngle(COTE, this.penche))
  }
}

/** Où elle en est de sa charge : la main droite explose à 0, la gauche à la moitié. */
const dUneMain = ({ main, bouffee }: VueDuDeuxieme): number => ((main < 0 ? 0 : 0.5) + bouffee / 2) % 1

/** Où en est sa figure à ce moment d'un vol : elle part et finit toujours à la même vitesse, quel que soit le temps qu'il dure. `relance` : ce qu'il en restera quand une autre explosion la prendra. */
function enVol(depuis: number, duree: number, relance: number): number {
  const [part, arrive] = [Math.min(SE_JETTE, duree * 0.25), Math.min(SE_POSE, duree * 0.3)]
  if (depuis < part) return melanger(FRAPPEE, JETEE, depuis / part)
  if (relance > 0) return melanger(JETEE, COUPEE, (depuis - part) / (duree - relance - part))
  if (depuis > duree - arrive) return Math.min(1, melanger(1, CHERCHE, (duree - depuis) / arrive))
  return melanger(JETEE, CHERCHE, (depuis - part) / (duree - part - arrive))
}

const TOUR = new THREE.Quaternion()
const [DEVANT, COTE, HAUT] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)]
