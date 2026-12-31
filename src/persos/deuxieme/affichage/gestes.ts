import * as THREE from 'three'
import { FonduDesChocs, GESTES_DE_CHOC } from '../../../affichage/encaisses'
import { Calque, cote } from '../../../affichage/animations'
import { GESTES_DE_SAUT, SautsNatifs } from './sauts'
import { Gestes } from '../../../affichage/gestes'
import type { Perso } from '../../../affichage/perso'
import { angleCourt, borner, lisser, melanger, palier } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import type { Evenement } from '../simulation/evenements'
import { TOUS_LES_COUPS } from '../simulation/combat/coups-de-situation'
import { TOUTES_LES_ESQUIVES } from '../simulation/combat/esquive'
import { AVANT_LE_RETOUR } from '../../../simulation/boss/combat'
import { GRANDE_VRILLE } from '../simulation/combat/grande-esquive'
import { BONDIT, RETOMBE } from '../simulation/combat/renvoi'
import { S_EN_REMET, Y_VA } from '../simulation/combat/saisie'
import { SCENES } from '../simulation/combat/jauge'
import { SUR_LES_MAINS } from '../simulation/rebond'
import { Assiette } from './assiette'
import { Appuis } from '../../../affichage/appuis'
import { Reprise } from './reprise'
import { Buste } from './buste'
import { ATTENTE, Attentes, type Claquement, SES_ATTENTES } from './attentes'
import { Bras, mainsQuiPoussent, PREVU } from './bras'
import { CorpsSouple, type Partout, type Vie } from './corps-souple'
import { type Figure, FUSEE, jetee, LES_FIGURES, rebond, relance } from './figures'
import { Filee } from './filee'
import type { VueDuDeuxieme } from './vue'

/** Ce que sa route change à sa charge : lancée elle s'allonge, en virage une main descend vers le sol, et elle dérape pour repartir dans l'autre sens. */
const EN_ROUTE = ['File a fond', 'File virage', cote('File virage', true)] as const
const SIENNES = [...GESTES_DE_CHOC, ...SES_ATTENTES, ...LES_FIGURES, 'File', ...EN_ROUTE, 'File derape', 'File au mur', 'Pied au mur', cote('Pied au mur', true), 'Passe', cote('Passe', true), 'Retombe', cote('Retombe', true)]
const DE_COMBAT = [...[...TOUS_LES_COUPS, ...TOUTES_LES_ESQUIVES, GRANDE_VRILLE, ...SCENES.poings, ...SCENES.pieds].map(({ nom }) => nom), 'Garde de rue', 'Bond de rue', 'Garde fermee', 'Garde avance', 'Garde encaisse', 'Tir', 'Tir charge', 'Eclipse', 'Arrete une voiture', 'Creve le moteur', 'Retient une voiture', 'Frappe le flanc'].flatMap((nom) => [nom, cote(nom, true)])
/** D'un coup au suivant, elle ne s'arrête pas : le premier s'efface en ce temps-là. Elle entre dans le premier un peu plus doucement, et se remet en garde en celui-ci. Une esquive l'arrache à ce qu'elle faisait en ce dernier. En secondes. */
const [D_UN_COUP_A_L_AUTRE, SE_BAT, SE_REMET, S_ARRACHE] = [0.12, 0.1, 0.2, 0.07]
/** Le temps d'une transition entre la marche et la course, et celui, plus posé, de son retour à l'attente, en secondes. */
const [PAS_A_PAS, RETOUR] = [0.24, 0.6]
/**
 * Son freinage, joué une fois quand on lâche la direction : elle plante, bloque, puis se relève sur place.
 * Rien à une vitesse de marche, tout entier à partir de sa course au clavier (voir `palier`). Repartir, sauter ou frapper le coupe.
 */
const FREINAGE = 'Freinage'
const [SANS_FREINAGE, FREINAGE_ENTIER] = [3, 8.5]
/** Le fondu pendant le freinage, assez court pour que l'arrêt reste franc, et le temps que met sa fin à s'effacer. En secondes. */
const [FRANC, FINIT_DE_FREINER] = [0.08, 0.15]
/** Une occupation s'installe en ce temps-là, et rend la place à son attente en celui-ci, en secondes. */
const [ENTREE, SORTIE] = [0.4, 0.9]

/** Elle rentre la tête en ce temps-là, et un coup arrêté la secoue en celui-ci, en secondes. Son geste s'efface à partir de cette part. Elle prend son pas à cette vivacité. */
const [SE_COUVRE, SECOUEE, S_EFFACE, PREND_SON_PAS] = [0.09, 0.05, 0.6, 14]
/**
 * Les moments d'une figure, de 0 à 1. Jusqu'au premier, l'explosion la frappe et la tient. Elle est jetée jusqu'au deuxième, et file jusqu'au troisième.
 * Alors ses jambes passent devant, et elle cherche le bord. Ces deux bouts-là durent toujours ce temps-là, en secondes : un vol plus long n'étire que le milieu.
 */
const [FRAPPEE, JETEE, FILEE] = [0.08, 0.2, 0.5]
const [SE_JETTE, SE_POSE] = [0.1, 0.3]
/** Une autre explosion va la relancer : elle s'y prépare ce temps-là avant, en secondes. Quand elle part, elle en est là de sa figure. */
const [SE_PREPARE, PREPAREE] = [0.14, 0.055]
/** Sans rien qui l'attende, elle laisse là une figure, un rebond, ou son super saut : la suite de sa courbe l'emporte. */
const PLANE_DES = { figure: FILEE, rebond: 0.74, fusee: 0.45 }
/** Son super saut : elle est toute droite dès ce moment-là, ce temps-là après l'explosion, en secondes. Elle s'ouvre à mesure que son élan s'épuise, de cette part de sa vitesse à celle-ci. */
const [FLECHE, SE_DRESSE, S_OUVRE, OUVERTE] = [0.13, 0.12, [0.88, 0.12], 0.8] as const
/** Ceux d'un rebond : ses mains touchent le bord, l'explosion la frappe, et elle en part. Elle plonge vers lui pendant ce temps-là, en secondes, et ses mains le tiennent un peu avant d'y être. */
const [MAINS_POSEES, BAM, REPART] = [0.2, 0.33, 0.36]
const [PLONGE, ATTRAPE] = [0.2, 0.045]
/** Espace est tombé un peu tard : elle y est déjà, et bascule d'ici sur ses mains. */
const EN_RETARD = 0.08
/** Sur le bord, ses mains se posent à cette distance devant elle, et de chaque côté. En mètres. */
const [DEVANT_ELLE, DE_COTE] = [0.46, 0.2]
/** Une explosion la prend d'un coup : le geste d'avant s'efface en ce temps-là, en secondes. Un geste qui en suit un autre met plus longtemps. */
const [CLAQUE, ENCHAINE] = [0.05, 0.13]
/** En charge, elle passe d'une pose à l'autre en ce temps-là, en secondes. Et une explosion plus forte que les autres la secoue de tant, en m/s. */
const [GLISSE, SECOUE] = [0.22, 7]
/** En vol, rien ne la porte que ses mains : tout son corps bouge tant de fois plus vite, et leurs coups la secouent tant de fois plus. */
const [PLUS_VIF, PLUS_SECOUEE] = [2.2, 1.9]
/** Une explosion lui fait faire un tour entier en ce temps-là, au plus. Elle a fini un peu avant le bord, et ne commence pas s'il lui en faut moins que ça. En secondes. */
const [TOUT_LE_TOUR, AVANT_LE_BORD, ASSEZ_DE_TEMPS] = [0.62, 0.06, 0.2]
/** Elle arrive plus tôt que prévu : elle finit son tour en ce temps-là, en secondes. */
const FINIT_VITE = 0.14
/** En vol libre, rien ne la presse : il dure un peu plus, en secondes. */
const EN_LIBERTE = 0.8
/** Un peu avant le sol, elle laisse son geste pour tendre les jambes. S'il est plus proche que ce second temps-là après une explosion, ou que ce troisième après un saut, elle se reçoit tout de suite. Le dernier : si elle va rouler, elle plonge vers le sol. En secondes. */
const [VA_TOUCHER, TOUT_PRES, ASSEZ_HAUT, VA_ROULER] = [0.12, 0.55, 0.35, 0.22]
/** Elle passe le haut de sa courbe entre ces deux vitesses, vers le haut puis vers le bas, en m/s, et jamais moins vite que ça, en parts de ce geste par seconde : tout en haut, elle ne pèse plus rien, mais ne s'arrête pas. Un saut sans explosion garde d'abord le geste de tout le monde : jusqu'à cette vitesse-là. */
const [PASSE, LANCE] = [[16, -20], 5] as const
const AU_MOINS = 0.55
/** Elle repart du pied qui était devant : où en est alors sa course, de 0 à 1. */
const [PIED_GAUCHE, PIED_DROIT] = [0.1, 0.6]
/** Entre deux gestes sans explosion, elle passe de l'un à l'autre en ce temps-là, en secondes. */
const PLANE = 0.24
/** Vers un bord, elle suit la pente de sa route de cette part, puis se redresse entre ces deux moments de sa figure. En vol libre, de celle-ci seulement, et entre ces deux angles, en radians. */
const [SUIT_SA_PENTE, SE_REDRESSE, EN_VOL_LIBRE, DRESSEE, PIQUE] = [0.6, [0.5, 0.85], 0.45, -0.3, 0.42] as const
/** Le souffle l'emporte à reculons, puis elle se retourne entre ces deux moments. */
export const SE_RETOURNE = [0.14, 0.6] as const
/** La figure de son second saut est presque finie après ce temps, en secondes : son élan l'emporte dans la suite. */
const FIGURE_FINIE = 0.36
/** Les mouvements où son geste d'explosion continue. */
const EN_L_AIR = ['propulsion', 'vers un bord', 'rebond', 'arc', 'super saut', 'envol', 'chute']
/** Ceux où elle court, ou file, au bout de ses explosions. */
const EN_CHARGE = ['charge', 'charge murale']
/** Ses sauts sans explosion. */
const SAUTE = ['saut', 'saut lâché', 'second saut']
/** Ceux où elle entre d'un geste vif, en gardant l'élan du précédent. */
const FILE = [...EN_CHARGE, 'vol']
/** Face au mur, elle s'en écarte un peu : ses genoux ont besoin de place. Plus encore quand elle y pose le pied. Le long, elle penche vers le vide, en radians. */
const [ECART, ECART_DU_PIED, PENCHE] = [0.42, 0.32, 0.55]
/** Une explosion peut la tourner d'un coup vers ailleurs, d'au moins cet angle en une image, en radians : son corps suit très vite, mais sans sauter. */
const [RETOURNEE, SE_TOURNE] = [0.4, 24]
/** En vol, elle se penche en avant d'autant, en radians, et tout son corps suit la pente de sa route : de cette part en montant, et de celle-ci en plongeant, la tête la première. Et elle se couche plus encore dans ses virages : de tant par radian par seconde, et au plus de tant, en radians. */
const [EN_AVANT, EN_MONTANT, EN_PLONGEANT, SE_COUCHE, COUCHEE] = [0.36, 0.95, 1.05, 0.17, 0.62]
const DU_BRAS = /^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)/
const DU_BUSTE = /^(dos|torse|epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)/
/** Sous cette vitesse, en m/s, c'est tout son corps qui jette la petite. Elle y entre en ce temps-là, en secondes. */
const [A_L_ARRET, SE_JETTE_UNE] = [1.5, 0.06]
/** Quand elle se bat, sa tête, son dos et ses bras traînent, dépassent, et reviennent : de cette part, et tant de fois plus vite qu'en vol. Ce qui frappe traîne moins : il doit toucher juste. Ses jambes, elles, tiennent le sol. */
const [SE_BALANCE, FRAPPE_JUSTE, PLUS_SEC] = [0.85, 0.35, 1.7]
const PARTOUT: readonly Partout[] = ['tronc', 'brasG', 'brasD', 'jambeG', 'jambeD']

/** Elle passe de ce qu'elle faisait au geste qui l'éclipse, en ce temps-là. En secondes. */
const S_ARMER = 0.035

/** Elle monte ou descend, face au mur. Sinon, elle file le long. */
const faceAuMur = ({ appui }: VueDuDeuxieme): boolean => Math.abs(Math.cos(appui.angle)) > 0.6

/** Ce qu'une explosion lui fait faire, et où elle en est, de 0 à 1. */
interface Geste {
  readonly figure: Figure
  place: number
  /** L'explosion n'est pas encore partie : elle s'y prépare. */
  prepare: boolean
}

/** Ses gestes : ceux de tout le monde, et ceux où ses explosions la jettent. */
export class GestesDuDeuxieme extends Gestes {
  /** Ce qui claque dans ses mains à cette image, quand elle s'occupe. */
  readonly claquements: Claquement[] = []
  private readonly attentes = new Attentes()
  private aPied = false
  /** Sa vitesse tant qu'elle pousse, et le freinage en cours : depuis quand, et à quel point il se voit. */
  private elanAvant = 0
  private freinage: { depuis: number; poids: number } | null = null
  /** Faux si elle a ses anciens gestes : elle freine alors comme avant. */
  private readonly aSonFreinage: boolean
  private readonly appuis: Appuis
  private readonly reprise: Reprise
  private readonly buste: Buste
  private pasDeTemps = 0
  private etaitPosee = false
  private occupee = false
  /** Elle est restée tranquille à cette image. */
  private tranquille = false
  private readonly armer: Calque
  private readonly souple: CorpsSouple
  private readonly assiette = new Assiette()
  private readonly bras: Bras
  private geste: Geste | null = null
  /** La jambe qui passera devant, tout droit : une fois l'une, une fois l'autre. */
  private droite = false
  /** Elle rebondit, ou plonge déjà vers le bord les mains devant. Le temps qu'il lui restait en commençant. */
  private plongeon: number | null = null
  /** Où elle en était quand ses mains ont touché le bord. */
  private posee = MAINS_POSEES
  /** Là où ses mains se posent, et de quel côté elle passe par-dessus elles. */
  private readonly prise = { x: 0, y: 0, z: 0, dx: 0, dz: 1 }
  /** Comment elle file, en charge. */
  readonly filee = new Filee()
  /** Elle dérape pour repartir dans l'autre sens : la vitesse qu'elle avait en commençant, en m/s. */
  private derapait: number | null = null
  /** Un pied posé sur le mur : le gauche, puis le droit. */
  private piedGauche = false
  private appuyait = false
  private arme = 0
  /** Une explosion l'a envoyée en l'air : tant qu'elle y est, ses jambes ne courent pas. */
  private lancee = false
  private filait = false
  /** Sans rien qui l'attende, elle passe le haut de sa courbe et retombe. Où elle en est, de 0 à 1, et si c'est le pied droit qui est devant. */
  private plane = false
  private passe = 0
  private pasDroit = false
  /** De combien elle s'écarte du mur, et de combien elle monte ou descend à hauteur de ses mains, en mètres. */
  private face = 0
  private hisse = 0
  /** Une explosion la retourne d'un coup : de combien elle regarde encore ailleurs, en radians. `dosAuVol` : autant, quand elle part à reculons. */
  private pivot = 0
  private dosAuVol: number | null = null
  /** La pente où l'explosion la jette, en radians, et la vitesse où son super saut l'a prise, en m/s. */
  private pente = 0
  private decollage = 1
  private capAvant = 0
  /** Le geste de combat en cours, avec son côté. Null : elle ne se bat pas. Et de quel côté elle tient sa garde. */
  private combat: string | null = null
  private gardeAGauche = false
  /** Dans sa garde, elle avance, de 0 à 1. Et où en est le coup qu'elle arrête. */
  private marche = 0
  private choc = 1
  /** Où en est son esquive. */
  private evite = 1
  private eclipsee = false
  /** Elle arrête une voiture. */
  private aLaVoiture = false
  /** Elle charge une explosion, ou la jette de tout son corps. */
  private tirait = false
  /** Le geste de la petite, posé sur sa course : d'une main, puis de l'autre. Et à quel point il y est. */
  private readonly chocs = new FonduDesChocs()
  private readonly jets: readonly Calque[]
  private dernierJet: VueDuDeuxieme['jet'] = null
  private partDuJet = 0
  /** De 0 à 1 : à quel point tout son corps vit autour de sa pose. Et sa vitesse à l'image d'avant. */
  private readonly vie: Vie = { tronc: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 }
  private readonly allure = new THREE.Vector3()

  /** Ses quatre sauts faits dans Blender, s'ils sont là, et le geste qu'ils montrent. */
  private readonly sauts: SautsNatifs | null
  private sautMontre: string | null = null
  private readonly aDoigts: readonly string[]

  constructor(perso: Perso) {
    const natifs = perso.moule.animations.has(GESTES_DE_SAUT[0]!)
    super(perso, [...SIENNES, ...DE_COMBAT, ...(perso.moule.animations.has(FREINAGE) ? [FREINAGE] : []), ...(natifs ? GESTES_DE_SAUT : [])])
    this.sauts = natifs ? new SautsNatifs((nom) => this.piste(nom).duree) : null
    this.aDoigts = natifs ? [...GESTES_DE_SAUT, 'Sprint'] : []
    this.aSonFreinage = perso.moule.animations.has(FREINAGE)
    this.armer = new Calque(perso, 'Se charge', (os) => DU_BRAS.test(os))
    this.jets = [false, true].map((aGauche) => new Calque(perso, cote('Tir', aGauche), (os) => DU_BUSTE.test(os)))
    this.souple = new CorpsSouple(perso)
    this.appuis = new Appuis(perso)
    this.reprise = new Reprise(perso)
    this.buste = new Buste(perso)
    this.bras = new Bras(perso)
  }

  /** De 0 à 1 : à quel point ses doigts sont ceux posés dans Blender, que le jeu ne doit pas refaire. */
  get doigtsNatifs(): number {
    return Math.min(1, this.aDoigts.reduce((part, nom) => part + Math.max(0, this.piste(nom).part.valeur), 0))
  }

  override reagir(evenement: Evenement, vue: VueDuDeuxieme): void {
    this.sauts?.signal(evenement, vue, this.phase)
    super.reagir(evenement, vue)
    if (evenement.nom === 'retour') {
      this.geste = this.plongeon = this.dosAuVol = null
      this.lancee = this.filait = this.plane = false
      this.derapait = this.dernierJet = null
      this.partDuJet = 0
      this.arme = this.face = this.hisse = this.pivot = 0
      this.attentes.oublier()
      for (const ou of PARTOUT) this.vie[ou] = 0
      this.souple.oublier()
      this.chocs.oublier()
      this.filee.oublier()
      this.assiette.oublier()
      this.bras.oublier()
      this.sautMontre = null
    }
    if (evenement.nom === 'second saut' || evenement.nom === 'saut') this.geste = null
    // Celui qu'elle vise est de côté : son bras se tend vers lui, où que regarde son corps.
    if (evenement.nom === 'tir' && !evenement.gros) {
      const ecart = Math.abs(angleCourt(Math.atan2(evenement.dx, evenement.dz) - vue.cap))
      if (ecart > 0.35) this.bras.viser(evenement.main, { x: evenement.dx, y: evenement.dy, z: evenement.dz })
    }
    if (evenement.nom !== 'explosion') return
    const { genre, dx, dy, dz, force, tour } = evenement
    if (genre === 'super saut') {
      this.decollage = Math.max(1, vue.vy)
      // Son saut chargé a ses propres gestes.
      if (!this.sauts?.actif) this.prendre(FUSEE)
    } else if (genre === 'propulsion' || genre === 'relance' || genre === 'bout') {
      this.pente = Math.asin(borner(dy, -1, 1))
      this.vitesseTasse += 1.6
      // Elle s'y était préparée.
      if (this.geste?.prepare) this.geste.prepare = false
      else {
        const tourne = angleCourt(vue.cap - this.capAvant - this.pivot)
        this.droite = !this.droite
        this.prendre(genre === 'relance' ? relance(tour, this.droite) : jetee(vue.duree ?? 1, tourne, this.droite, vue.relance !== null, this.pente))
        if (this.geste!.figure.nom.startsWith('Volte')) this.dosAuVol = -tourne
      }
      const { salto = 0, vrille = 0 } = this.geste!.figure
      this.emporter(vue, salto, vrille)
    } else if (genre === 'rebond') {
      if (this.geste) this.geste.place = Math.max(this.geste.place, BAM)
      this.vitesseTasse -= 2.4
    } else if (genre === 'départ' || genre === 'appui') {
      this.filee.lancer()
      this.animations.couper(CLAQUE)
    } else if (genre === 'main') this.pousserDUneMain(dx, dy, dz, vue)
    else if (genre === 'frein') this.animations.couper(CLAQUE)
    else {
      if (genre === 'vol') this.filee.lancer(0.4 + 0.6 * force)
      const secoue = force * SECOUE * (genre === 'vol' ? PLUS_SECOUEE : 1)
      this.souple.pousser(dx * secoue, dy * secoue, dz * secoue)
    }
  }

  /** Une seule main la pousse : son corps part de l'autre côté. S'il en a le temps, il se laisse emporter et fait tout le tour. */
  private pousserDUneMain(x: number, y: number, z: number, vue: VueDuDeuxieme): void {
    this.bras.pousser({ x, y, z }, vue.cap)
    const [main, autre] = mainsQuiPoussent(x, z, vue.cap)
    const { salto, vrille } = this.assiette
    const deja = salto.tourne || vrille.tourne || /^(Renversee|Relancee|Volte)/.test(this.geste?.figure.nom ?? '')
    if (autre === undefined && !deja) this.emporter(vue, 0, main === -1 ? 1 : -1)
  }

  /** L'explosion la fait tourner, tant qu'elle vole : elle a fini juste avant d'arriver. */
  private emporter(vue: VueDuDeuxieme, salto: number, vrille: number): void {
    const temps = vue.reste === null ? Math.min(EN_LIBERTE, vue.retombeDans) : Math.min(TOUT_LE_TOUR, vue.reste - AVANT_LE_BORD)
    if (temps < ASSEZ_DE_TEMPS) return
    if (salto) this.assiette.salto.lancer(salto, temps)
    if (vrille) this.assiette.vrille.lancer(vrille, temps)
  }

  private prendre(figure: Figure, place = 0, fondu = CLAQUE, prepare = false): void {
    this.geste = { figure, place, prepare }
    this.plongeon = this.dosAuVol = null
    this.animations.couper(fondu)
  }

  override avancer(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    this.buste.retirer()
    this.pasDeTemps = dt
    super.avancer(vue, reglages, dt)
    this.buste.ajouter(this.aPied && vue.auSol && !this.freinage, vue.vitesse, dt)
  }

  protected override choisir(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    const { mouvement } = vue
    this.claquements.length = 0
    // Tout ce qui l'occupe ailleurs la sort de son attente.
    if (!this.tranquille) this.attentes.oublier()
    this.tranquille = false
    // Autre chose l'a occupée à l'image d'avant (coup, saut, choc) : ce freinage-là est fini.
    if (!this.aPied) {
      this.freinage = null
      this.elanAvant = 0
    }
    this.aPied = false
    this.suivreSaRoute(vue, dt)
    if (this.prendreUnChoc(vue) || this.seBattre(vue, dt) || this.sEclipser(vue) || this.arreterUneVoiture(vue) || this.tirer(vue)) {
      this.sauts?.oublier()
      this.sautMontre = null
      return
    }
    if (this.sauter(vue, dt)) return
    const file = FILE.includes(mouvement)
    const enLAir = !vue.auSol && EN_L_AIR.includes(mouvement)
    this.lancee = !vue.auSol && (this.geste !== null || file || (this.lancee && enLAir))
    this.rebondir(vue)
    this.sePreparer(vue)
    if (file !== this.filait && this.lancee) this.animations.couper(file ? ENCHAINE : PLANE)
    this.filait = file
    if (this.geste) {
      const libre = vue.reste === null && vue.frappe === null && this.plongeon === null
      const { place, figure: { nom } } = this.geste
      const finie = libre && place >= (nom === FUSEE.nom ? PLANE_DES.fusee : mouvement === 'arc' ? PLANE_DES.rebond : PLANE_DES.figure)
      if (!this.enParkour && enLAir && !finie && !(libre && vue.avantLeSol < VA_TOUCHER)) {
        this.continuer(this.geste, vue, dt)
        return
      }
      // Elle garde l'élan de son geste : rien ne s'arrête d'un coup.
      this.animations.couper(finie ? PLANE : ENCHAINE)
      this.geste = this.plongeon = this.dosAuVol = null
      this.plane = false
    }
    this.planer(vue, enLAir)
    const appuyait = this.appuyait
    this.appuyait = vue.appuyee !== null
    if (vue.appuyee !== null) {
      if (!appuyait) {
        this.piedGauche = !this.piedGauche
        this.animations.couper(CLAQUE)
      }
      this.faire(cote('Pied au mur', this.piedGauche), vue.appuyee)
    } else if (mouvement === 'charge murale' && faceAuMur(vue)) this.tenir('File au mur', 0.6, dt)
    else if (file) this.filer(vue, dt)
    else if (this.plane) this.passer(vue, dt)
    else {
      if (this.depuisFigure > FIGURE_FINIE && this.depuisFigure < Infinity) {
        this.depuisFigure = Infinity
        this.animations.couper(ENCHAINE)
      }
      super.choisir(vue, reglages, dt)
    }
  }

  /** Ses sauts faits dans Blender passent avant ses anciens gestes. */
  private sauter(vue: VueDuDeuxieme, dt: number): boolean {
    const { sauts } = this
    if (!sauts) return false
    const ailleurs = this.enParkour || this.geste !== null || vue.appuyee !== null || vue.remise !== null || ['vol', 'charge murale', 'rebond', 'arc', 'propulsion', 'vers un bord', 'glissade', 'roulade'].includes(vue.mouvement)
    if (ailleurs) sauts.oublier()
    const image = sauts.jouer(vue, dt, this.phase)
    const reprise = sauts.finir()
    if (!image) {
      if (this.sautMontre !== null) this.animations.couper(ENCHAINE)
      this.sautMontre = null
      if (reprise !== null) this.phase = reprise
      return false
    }
    if (image.nom !== this.sautMontre) this.animations.couper(image.fondu)
    this.sautMontre = image.nom
    this.faire(image.nom, image.place)
    this.lancee = this.plane = false
    // Ses poses s'écrasent et s'étirent déjà d'elles-mêmes.
    this.vitesseTasse = 0
    return true
  }

  /** De combien elle est dans son attente de base : la main sur la taille prend alors sa forme dessinée. */
  get mainPosee(): number {
    return Math.max(0, Math.min(1, this.piste('Repos').part.valeur + this.piste(ATTENTE).part.valeur))
  }

  /** À l'arrêt, elle a sa façon à elle d'attendre, puis elle s'occupe : voir `attentes.ts`. */
  protected override attendre(vue: VueDuDeuxieme, dt: number): void {
    if (!this.arrete(vue)) return
    this.tranquille = true
    // Elle se relève de son freinage : son attente commencera là où il la laisse, sa première pose.
    if (this.freinage) {
      this.piste(ATTENTE).place = 0
      this.piste(ATTENTE).but += this.piste('Repos').but
      this.piste('Repos').but = 0
      this.reprise.oublier()
      return
    }
    if (!this.etaitPosee) this.reprise.commencer()
    const [repos, sienne] = [this.piste('Repos'), this.piste(ATTENTE)]
    sienne.but += repos.but
    repos.but = 0
    sienne.boucler(dt)
    const fait = this.attentes.avancer(dt, (nom) => this.piste(nom).duree, (claquement) => this.claquements.push(claquement))
    if (!fait) {
      if (this.occupee) this.reprise.commencer()
      this.occupee = false
      return
    }
    this.occupee = true
    this.reprise.oublier()
    const { duree } = this.piste(fait.nom)
    this.piste(fait.nom).place = fait.place
    // Elle entre dans son geste et en sort en douceur : sa fin ne la repose pas d'un coup.
    this.animations.remplacer(fait.nom, palier(0, ENTREE, fait.place * duree) * palier(0, SORTIE, (1 - fait.place) * duree))
  }

  /** Ses mains s'allument, puis claquent en arrière. Ensuite, plus personne ne la voit. */
  private sEclipser({ eclipse }: VueDuDeuxieme): boolean {
    const avant = this.eclipsee
    this.eclipsee = eclipse !== null
    if (eclipse === null) return false
    if (!avant) this.animations.couper(S_ARMER)
    this.geste = this.plongeon = this.dosAuVol = null
    this.plane = false
    this.lancee = eclipse.phase === 'file'
    this.faire('Eclipse', eclipse.phase === 'arme' ? eclipse.place : 1)
    return true
  }

  /** Face à elle, ou sur son capot. */
  private arreterUneVoiture({ prise }: VueDuDeuxieme): boolean {
    const avant = this.aLaVoiture
    this.aLaVoiture = prise !== null
    if (!prise) {
      if (avant) this.animations.couper(SE_REMET)
      return false
    }
    if (!avant) this.animations.couper(SE_BAT)
    this.geste = this.plongeon = this.dosAuVol = null
    this.lancee = this.plane = false
    this.faire(prise.geste, prise.place)
    return true
  }

  /**
   * Campée, elle charge la grosse puis la jette : la première moitié de son geste suit ce qu'elle a chargé.
   * Et à l'arrêt, la petite a tout son corps derrière elle. En courant, seuls son buste et ses bras la jettent : voir `jeter`.
   */
  private tirer({ visee, jet, retour, auSol, vitesse }: VueDuDeuxieme): boolean {
    const avant = this.tirait
    const entier = visee !== null || retour !== null || (jet !== null && auSol && vitesse < A_L_ARRET)
    this.tirait = entier
    if (!entier) {
      if (avant) this.animations.couper(SE_REMET)
      return false
    }
    if (!avant) this.animations.couper(visee ? SE_BAT : SE_JETTE_UNE)
    this.geste = this.plongeon = this.dosAuVol = null
    this.lancee = this.plane = false
    // Elle se ramasse vite, puis de moins en moins.
    // Un bras saisi : la paume posée dessus, puis tout son corps suit l'explosion qui part.
    if (retour) this.faire(cote('Tir', retour.aGauche), retour.age < AVANT_LE_RETOUR ? Math.min(0.5, (retour.age / Y_VA) * 0.5) : 0.5 + 0.5 * Math.min(1, (retour.age - AVANT_LE_RETOUR) / S_EN_REMET))
    else if (visee) this.faire('Tir charge', visee.lachee === null ? 0.5 * (1 - (1 - visee.charge) ** 3) : 0.5 + 0.5 * visee.lachee)
    else this.faire(cote('Tir', jet!.aGauche), jet!.place)
    return true
  }

  /** Lancée, elle jette la petite par-dessus sa course, ou son saut : le buste et les bras seulement. */
  private jeter({ jet, visee }: VueDuDeuxieme, dt: number): void {
    const par_dessus = jet !== null && visee === null && !this.tirait
    if (jet && par_dessus) this.dernierJet = jet
    this.partDuJet = lisser(this.partDuJet, par_dessus ? 1 : 0, par_dessus ? 30 : 12, dt)
    const { dernierJet } = this
    if (!dernierJet || this.partDuJet < 0.02) return
    this.jets[dernierJet.aGauche ? 1 : 0]!.poser(dernierJet.place, this.partDuJet)
  }

  /** Un coup l'a prise : tout ce qu'elle faisait s'arrête là. */
  private prendreUnChoc({ choc }: VueDuDeuxieme): boolean {
    this.chocs.passer(this.animations, choc?.nom ?? null)
    if (!choc) return false
    this.combat = this.geste = this.plongeon = this.dosAuVol = null
    this.lancee = this.plane = this.filait = false
    this.assiette.oublier()
    this.faire(choc.nom, choc.place)
    return true
  }

  /** Un coup, une esquive, un bond, ou sa garde. Vrai si elle se bat. */
  private seBattre(vue: VueDuDeuxieme, dt: number): boolean {
    const { coup, bond, esquive, vrille, renvoi } = vue
    const avant = this.combat
    // Chaque coup finit armé de l'autre côté : sa garde aussi.
    // Elle jaillit ramassée, puis détone à bout portant.
    const [nom, aGauche, place] = renvoi ? (renvoi.age < BONDIT ? ['Bond de rue', false, renvoi.age / BONDIT] : ['Detonation', false, Math.min(1, 0.3 + 0.7 * ((renvoi.age - BONDIT) / RETOMBE))]) : vrille ? [GRANDE_VRILLE.nom, vrille.aDroite, vrille.place] : coup ? [coup.geste.nom, coup.aGauche, coup.place] : esquive ? [esquive.geste.nom, esquive.aDroite, esquive.place] : bond ? ['Bond de rue', bond.aGauche, bond.place] : ['', false, 0]
    const encore = esquive !== null && esquive.place < this.evite
    this.evite = esquive?.place ?? 1
    if (renvoi || vrille || coup || esquive || bond) {
      this.combat = cote(nom, aGauche)
      if (this.combat !== avant || encore) this.animations.couper(esquive || vrille ? S_ARRACHE : avant === null ? SE_BAT : D_UN_COUP_A_L_AUTRE)
      if (coup || esquive || vrille) this.gardeAGauche = !aGauche
      this.geste = this.plongeon = this.dosAuVol = null
      this.lancee = this.plane = false
      this.faire(this.combat, place)
      return true
    }
    this.combat = null
    if (vue.garde) {
      this.seCouvrir(vue.garde, avant, dt)
      return true
    }
    if (vue.enGarde && this.arrete(vue)) {
      this.combat = 'Garde de rue'
      if (avant !== this.combat) this.animations.couper(SE_REMET)
      this.tenir(cote('Garde de rue', this.gardeAGauche), 0, dt)
      return true
    }
    if (avant !== null) this.animations.couper(SE_REMET)
    return false
  }

  /** Les mains sur le front, elle attend, ou avance en passant d'un pied sur l'autre. Un coup arrêté la tasse, et elle revient dessus. */
  private seCouvrir({ pas, avance, choc, aGauche }: NonNullable<VueDuDeuxieme['garde']>, avant: string | null, dt: number): void {
    const { animations } = this
    this.combat = 'Garde fermee'
    if (avant !== this.combat) {
      animations.couper(SE_COUVRE)
      this.marche = 0
    }
    this.geste = this.plongeon = this.dosAuVol = null
    this.lancee = this.plane = false
    this.tenir('Garde fermee', 0, dt)
    this.marche = lisser(this.marche, choc === null ? avance : 0, PREND_SON_PAS, dt)
    this.piste('Garde avance').place = pas
    animations.remplacer('Garde avance', this.marche)
    if (choc !== null) {
      const encaisse = cote('Garde encaisse', aGauche)
      if (choc < this.choc) animations.couper(SECOUEE)
      this.piste(encaisse).place = choc
      animations.remplacer(encaisse, 1 - palier(S_EFFACE, 1, choc))
    }
    this.choc = choc ?? 1
  }

  /** Rien ne l'attend, et le sol est loin : sa courbe l'emporte. Un saut commence par le geste de tout le monde, et une figure se finit. */
  private planer(vue: VueDuDeuxieme, enLAir: boolean): void {
    const { plane, depuisFigure } = this
    const tolere = plane || vue.mouvement === 'second saut' ? VA_TOUCHER : this.lancee ? TOUT_PRES : ASSEZ_HAUT
    const lance = this.lancee ? enLAir : (enLAir || SAUTE.includes(vue.mouvement)) && (plane || vue.vy < LANCE) && (depuisFigure > FIGURE_FINIE || depuisFigure === Infinity)
    this.plane = lance && !vue.auSol && !this.enParkour && vue.retombeDans > (vue.vaRouler ? Math.max(tolere, VA_ROULER) : tolere)
    if (!this.plane || plane) return
    this.passe = 0
    if (this.lancee) this.pasDroit = this.droite
    else {
      this.pasDroit = this.piste('Saut en course').part.valeur > 0.5
      this.animations.couper(PLANE)
    }
  }

  /** Son corps suit sa courbe : jamais il ne s'arrête sur une pose, ni ne revient en arrière. */
  private passer({ vy }: VueDuDeuxieme, dt: number): void {
    const [haut, bas] = PASSE
    const avant = this.passe
    this.passe = Math.max(avant + (avant > 0 && avant < 0.75 ? AU_MOINS * dt : 0), palier(haut, bas, vy))
    if (this.passe < 1) this.faire(cote('Passe', this.pasDroit), this.passe)
    else {
      if (avant < 1) this.animations.couper(PLANE)
      this.tenir(cote('Retombe', this.pasDroit), 0, dt)
    }
    this.phase = this.pasDroit ? PIED_DROIT : PIED_GAUCHE
  }

  /** Elle file, stable, portée par ses deux mains. Seule sa route change sa pose. */
  private filer({ derape, mouvement, vitesse }: VueDuDeuxieme, dt: number): void {
    const { animations, filee: { fond, vire } } = this
    const vit = mouvement === 'vol' ? dt * PLUS_VIF : dt
    this.tenir('File', 0.6, vit)
    for (const nom of EN_ROUTE) this.piste(nom).boucler(vit)
    animations.remplacer('File a fond', fond)
    animations.remplacer(cote('File virage', vire < 0), Math.abs(vire))
    if (!derape) this.derapait = null
    else {
      // Elle s'écrase sur sa jambe, puis se ramasse, à mesure que sa glissade s'épuise.
      this.derapait ??= Math.max(1, vitesse)
      this.piste('File derape').place = 1 - Math.min(1, vitesse / this.derapait)
      animations.remplacer('File derape', 1)
    }
  }

  /** Sa route tourne : elle s'y couche. Une explosion la retourne d'un coup : son corps suit très vite, mais sans sauter. */
  private suivreSaRoute(vue: VueDuDeuxieme, dt: number): void {
    const { mouvement, appui: { nx, nz }, cap } = vue
    const saute = angleCourt(cap - this.capAvant)
    this.capAvant = cap
    const retournee = Math.abs(saute) > RETOURNEE
    if (this.dosAuVol !== null && this.geste) this.pivot = this.dosAuVol * (1 - palier(...SE_RETOURNE, this.geste.place))
    else this.pivot = retournee ? angleCourt(this.pivot - saute) : lisser(this.pivot, 0, SE_TOURNE, dt)
    const tourne = (mouvement === 'charge' || mouvement === 'vol') && dt > 0 && !retournee && !vue.derape ? saute / dt : 0
    const deQuelCote = Math.sign(nx * Math.cos(cap) - nz * Math.sin(cap))
    const penche = mouvement === 'vol' ? -borner(tourne * SE_COUCHE, -COUCHEE, COUCHEE) : mouvement === 'charge murale' && !faceAuMur(vue) ? -PENCHE * deQuelCote : 0
    this.filee.avancer(tourne, penche, mouvement === 'vol', dt)
  }

  /** Espace est tombé au bon moment : elle quitte sa figure, et plonge vers le bord les mains devant. Un peu tard, elle s'y retrouve d'un coup. */
  private rebondir(vue: VueDuDeuxieme): void {
    if (this.plongeon !== null) {
      if (vue.mouvement !== 'vers un bord' && vue.mouvement !== 'rebond') this.plongeon = null
      return
    }
    const plonge = vue.mouvement === 'vers un bord' && vue.retenu && vue.reste !== null && vue.reste < PLONGE
    if (!plonge && vue.mouvement !== 'rebond') return
    this.droite = !this.droite
    const tourne = vue.force > 0 && vue.vitesse > 1 ? angleCourt(vue.demande - Math.atan2(vue.vx, vue.vz)) : 0
    this.prendre(rebond(tourne, this.droite), plonge ? 0 : EN_RETARD, plonge ? ENCHAINE : CLAQUE)
    this.plongeon = plonge ? Math.max(0.02, vue.reste!) : 0
    this.posee = plonge ? 0 : EN_RETARD
  }

  /** Une autre explosion l'attend au bout de son vol : elle se ramasse autour de la main qui la poussera. */
  private sePreparer({ mouvement, relance: tourne, reste }: VueDuDeuxieme): void {
    if (mouvement !== 'vers un bord' || tourne === null || reste === null || reste > SE_PREPARE || this.geste?.prepare) return
    if (this.geste && this.geste.place >= FRAPPEE) this.prendre(relance(tourne, this.droite), 0, ENCHAINE, true)
  }

  /** Où elle en est de son geste. */
  private continuer(geste: Geste, vue: VueDuDeuxieme, dt: number): void {
    const { place: avant, figure } = geste
    const { duree } = this.piste(figure.nom)
    if (this.plongeon !== null) geste.place = this.surLesMains(vue, this.plongeon)
    else if (geste.prepare) geste.place = PREPAREE * palier(SE_PREPARE, 0, vue.reste ?? 0)
    else if (vue.frappe !== null) geste.place = vue.mouvement === 'arc' ? melanger(BAM, REPART, vue.frappe) : Math.max(avant, FRAPPEE * vue.frappe)
    else if (vue.reste !== null && vue.duree !== null) geste.place = Math.max(avant, enVol(vue.duree - vue.reste, vue.duree, vue.relance !== null))
    else if (figure === FUSEE) geste.place = Math.max(avant, vue.depuisDebut < SE_DRESSE ? (FLECHE * vue.depuisDebut) / SE_DRESSE : melanger(FLECHE, OUVERTE, palier(...S_OUVRE, vue.vy / this.decollage)))
    else geste.place = Math.min(1, avant + dt / duree)
    this.faire(figure.nom, geste.place)
    this.piste(figure.virage).place = geste.place
    this.animations.remplacer(figure.virage, figure.part)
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

  protected override courir(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    this.aPied = true
    this.suivreLeFreinage(vue, dt)
    super.courir(vue, reglages, dt)
    const { freinage } = this
    if (!freinage) return
    const piste = this.piste(FREINAGE)
    piste.place = Math.min(0.999, freinage.depuis / piste.duree)
    this.animations.remplacer(FREINAGE, freinage.poids * palier(0, FINIT_DE_FREINER, piste.duree - freinage.depuis))
  }

  /** Son freinage, tant qu'il se joue : depuis quand, et à quel point il se voit. */
  get freinageEnCours(): { depuis: number; poids: number } | null {
    return this.freinage
  }

  /** Il commence quand on lâche la direction en courant, et s'arrête si on repart. */
  private suivreLeFreinage({ mouvement, auSol, force, vitesse }: VueDuDeuxieme, dt: number): void {
    if (!this.aSonFreinage || mouvement !== 'course' || !auSol || force > 0) {
      this.freinage = null
      this.elanAvant = mouvement === 'course' && auSol ? vitesse : 0
      return
    }
    if (this.elanAvant > SANS_FREINAGE) this.freinage = { depuis: 0, poids: palier(SANS_FREINAGE, FREINAGE_ENTIER, this.elanAvant) }
    else if (this.freinage) {
      this.freinage.depuis += dt
      if (this.freinage.depuis >= this.piste(FREINAGE).duree) this.freinage = null
    }
    this.elanAvant = 0
  }

  /** Lâcher la direction, c'est son freinage à elle (ou rien, au pas) ; le demi-tour garde l'ancien. */
  protected override freiner(vue: VueDuDeuxieme, dt: number): void {
    if (!this.aSonFreinage || vue.mouvement === 'demi-tour') super.freiner(vue, dt)
  }

  protected override fondu(vue: VueDuDeuxieme, reglages: Reglages): number {
    // D'un geste à l'autre sur ses deux pieds (arrêt, occupations, marche, course), elle prend le temps de passer.
    if (this.freinage) return FRANC
    if (this.sautMontre !== null) return CLAQUE
    if (this.aPied) return Math.max(this.tranquille ? RETOUR : PAS_A_PAS, super.fondu(vue, reglages))
    if (EN_CHARGE.includes(vue.mouvement)) return GLISSE
    return this.lancee ? PLANE : super.fondu(vue, reglages)
  }

  /** Debout sur le sol, ses semelles le touchent ; à la course, elles ont le droit de le quitter. */
  protected override poserLesPieds(vue: VueDuDeuxieme): void {
    this.corps.position.y = 0
    if (!this.aPied || !vue.auSol) return
    this.corps.updateMatrixWorld(true)
    const vol = this.piste('Course').part.valeur + this.piste('Sprint').part.valeur
    this.buste.rebondir(this.pasDeTemps)
    this.appuis.poser(this.corps, 1 - Math.max(0, Math.min(1, vol)))
  }

  /** Lancée, c'est `Assiette` qui la penche. */
  protected override estTenu(vue: VueDuDeuxieme): boolean {
    return super.estTenu(vue) || this.freinage !== null || vue.choc !== null || this.combat !== null || this.eclipsee || this.aLaVoiture || vue.mouvement === 'charge murale' || (this.lancee && !EN_CHARGE.includes(vue.mouvement))
  }

  /** Quand elle arme son saut, son corps reste ferme : la force se voit dans ses mains. */
  protected override trembler(): number {
    return 0
  }

  /** Elle arme son super saut : les bras derrière elle, par-dessus sa course. Et ce que ses explosions jettent en avant laisse le reste de son corps derrière. */
  protected override completer(vue: VueDuDeuxieme, dt: number): void {
    this.arme = lisser(this.arme, vue.auSol && this.sautMontre === null ? palier(0.12, 0.45, vue.arme) : 0, 16, dt)
    if (this.arme > 0.01) this.armer.poser(1, this.arme * 0.92)
    this.jeter(vue, dt)
    const vit = this.geste !== null || vue.bond !== null || this.lancee || EN_CHARGE.includes(vue.mouvement) || vue.mouvement === 'vol'
    for (const ou of PARTOUT) {
      const but = vit ? 1 : this.combat !== null ? this.auCombat(ou, vue) : 0
      this.vie[ou] = lisser(this.vie[ou], but, but > 0 || this.combat !== null ? 40 : 9, dt)
    }
    const { corrige } = vue
    if (corrige && corrige.dans < PREVU) {
      const loin = Math.hypot(corrige.x, corrige.y, corrige.z) || 1
      this.bras.pousser({ x: corrige.x / loin, y: corrige.y / loin, z: corrige.z / loin }, vue.cap, Math.max(0, corrige.dans))
    }
    // Face à une voiture, son geste place déjà ses bras : la poussée d'une explosion les tirerait à travers elle.
    if (this.aLaVoiture) this.bras.oublier()
    this.bras.avancer(dt)
    const { allure } = this
    // Tant que l'explosion la tient, sa vitesse ne veut rien dire.
    const tenue = vue.frappe !== null || vue.mouvement === 'rebond'
    const [vx, vy, vz] = tenue ? allure.toArray() : [vue.vx, vue.vy, vue.vz]
    const [dvx, dvz] = [vx - allure.x, vz - allure.z]
    this.souple.avancer(this.vie, this.combat !== null && !vit ? PLUS_SEC : 1, dvx, vy - allure.y, dvz, vx, vy, vz, dt)
    const { salto, vrille } = this.assiette
    if (!this.lancee || this.enParkour) for (const tour of [salto, vrille]) tour.finir(FINIT_VITE)
    const libre = this.lancee && !EN_CHARGE.includes(vue.mouvement)
    this.assiette.avancer(libre ? dvx * Math.cos(vue.cap) - dvz * Math.sin(vue.cap) : 0, this.surSaPente(vue), dt)
    allure.set(vx, vy, vz)
    // Elle n'est plus posée : ses gestes reprennent la main, sans retard.
    if (!this.tranquille) {
      this.reprise.oublier()
      this.occupee = false
    }
    this.etaitPosee = this.tranquille
    this.reprise.avancer(dt)
  }

  /** À quel point cette partie de son corps balance pendant qu'elle se bat. */
  private auCombat(ou: Partout, { coup }: VueDuDeuxieme): number {
    if (ou.startsWith('jambe')) return 0
    if (!coup) return SE_BALANCE
    const { aGauche, geste: { membre, avant } } = coup
    // Dans une rafale, ses deux bras frappent.
    const frappe = membre === 'tete' ? ou === 'tronc' : ['main', 'coude'].includes(membre) && (avant !== undefined || ou === `bras${aGauche ? 'G' : 'D'}`) && ou !== 'tronc'
    return frappe ? FRAPPE_JUSTE : SE_BALANCE
  }

  /** De combien la pente de sa route la penche en avant, en radians : elle monte dressée, et plonge la tête la première. Vers un bord, elle se redresse avant d'y poser le pied. */
  private surSaPente({ mouvement, frappe, vy, vitesse }: VueDuDeuxieme): number {
    if (mouvement === 'vol') return EN_AVANT - Math.atan2(vy, vitesse) * (vy > 0 ? EN_MONTANT : EN_PLONGEANT)
    if (!this.lancee || mouvement === 'rebond' || FILE.includes(mouvement) || this.geste?.figure === FUSEE) return 0
    const pente = frappe !== null ? this.pente : Math.atan2(vy, vitesse)
    if (mouvement === 'vers un bord') return -pente * SUIT_SA_PENTE * (1 - palier(...SE_REDRESSE, this.geste?.prepare ? 0 : (this.geste?.place ?? 1)))
    return borner(-pente * EN_VOL_LIBRE, DRESSEE, PIQUE)
  }

  protected override basculer(vue: VueDuDeuxieme, dt: number): void {
    const auMur = vue.mouvement === 'charge murale'
    this.face = lisser(this.face, vue.appuyee !== null ? ECART_DU_PIED : auMur && faceAuMur(vue) ? ECART : 0, 20, dt)
    if (this.plongeon === null || vue.mouvement === 'arc') this.hisse = lisser(this.hisse, 0, 12, dt)
    super.basculer(vue, dt)
    this.bascule.position.z -= this.face
    this.bascule.position.y += this.hisse
  }

  protected override coucher(tour: THREE.Quaternion): void {
    if (Math.abs(this.pivot) > 1e-3) tour.premultiply(TOUR.setFromAxisAngle(HAUT, this.pivot))
    if (Math.abs(this.filee.couche) > 1e-3) tour.multiply(TOUR.setFromAxisAngle(DEVANT, this.filee.couche))
    this.assiette.coucher(tour)
  }
}

/** Où en est sa figure à ce moment d'un vol : elle part et finit toujours à la même vitesse, quel que soit le temps qu'il dure. `coupee` : une autre explosion l'attend au bout. */
function enVol(depuis: number, duree: number, coupee: boolean): number {
  const [part, arrive] = [Math.min(SE_JETTE, duree * 0.25), coupee ? SE_PREPARE : Math.min(SE_POSE, duree * 0.48)]
  if (depuis < part) return melanger(FRAPPEE, JETEE, depuis / part)
  const reste = duree - depuis
  if (reste < arrive) return coupee ? FILEE : melanger(1, FILEE, borner(reste / arrive, 0, 1))
  return melanger(JETEE, FILEE, (depuis - part) / Math.max(0.01, duree - part - arrive))
}

const TOUR = new THREE.Quaternion()
const [DEVANT, HAUT] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)]
