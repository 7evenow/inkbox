import * as THREE from 'three'
import { FonduDesChocs, GESTES_DE_CHOC } from '../../../affichage/encaisses'
import { Calque, cote, type Melange } from '../../../affichage/animations'
import { ArbreDeSaut, CHARGE, GESTES_DE_SAUT } from './arbre-de-saut'
import { Gestes } from '../../../affichage/gestes'
import type { Perso } from '../../../affichage/perso'
import { angleCourt, borner, lisser, melanger, palier, Ressort } from '../../../commun/maths'
import type { Reglages } from '../../../reglages'
import type { Evenement } from '../simulation/evenements'
import { Liant } from './liant'
import { GESTES_DE_CHARGE } from '../simulation/combat/charges'
import { GESTES_DE_DANSE } from '../simulation/combat/danses'
import { GARDE_DE_BOXE, GESTES_DE_BOXE } from '../simulation/combat/coups-de-boxe'
import { GESTES_EN_VOL } from '../simulation/combat/coups-en-vol'
import { GESTES_L1 } from '../simulation/combat/pouvoirs-l1'
import { TOUS_LES_COUPS } from '../simulation/combat/coups-de-situation'
import { TOUTES_LES_ESQUIVES } from '../simulation/combat/esquive'
import { DESSINEES as ESQUIVES } from '../simulation/combat/gestes-d-esquive'
import { AVANT_LE_RETOUR } from '../../../simulation/boss/combat'
import { GRANDE_VRILLE } from '../simulation/combat/grande-esquive'
import { BONDIT, RETOMBE } from '../simulation/combat/renvoi'
import { S_EN_REMET, Y_VA } from '../simulation/combat/saisie'
import { SCENES } from '../simulation/combat/jauge'
import { type GenreDeRenvoi, RENVOIS } from '../simulation/renvois'
import { Assiette } from './assiette'
import { Appuis } from '../../../affichage/appuis'
import type { MainAuJeu } from '../../../affichage/articulations'
import { MainsVivantes, mainsQuiExplosent, MAINS_DESSINEES, partDessinee } from './mains-vivantes'
import { auSolDe, Poignets } from './poignets'
import { Foulee } from '../../../affichage/foulee'
import { LanceLaVrille } from './lance-la-vrille'
import { COPIES, DESSINEES, PosesDeVol } from './poses-de-vol'
import { Pivot } from '../../../affichage/pivot'
import { allures, chocDUnSaut, parts } from '../../../affichage/seuils'
import { type Vivacite, Vivant } from '../../../affichage/vivant'
import { Reprise } from './reprise'

/** Ses appuis la prennent, et la laissent, à cette vivacité. */
const [SE_TIENT, LAISSE] = [14, 20]
/** Jusqu'où sa jambe suit le pied posé à la réception, en mètres. */
/** Ses sauts à elle gardent les bras qu'elle y a posés : l'air les ouvre à peine à la fin d'un saut ordinaire, et en grand dans une vraie chute. En parts de la vitesse où retombe un saut ordinaire. */
const PRISE_DU_GUIDE = [0.7, 2.3] as const
import { Buste } from './buste'
import { Debout } from './debout'
import { ATTENTE, Attentes, type Claquement, SES_ATTENTES } from './attentes'
import { Bras, mainsQuiPoussent, PREVU } from './bras'
import { CorpsEnLAir, OUVERTS } from './corps-en-l-air'
import { EpaulesEnMontee } from './epaules-en-montee'
import { PetitsCoups } from './petits-coups'
import { Plongee } from './plongee'
import { Roulade } from './roulade'
import { CorpsSouple, type Partout, type Vie } from './corps-souple'
import { depart, DU_R1, type Figure, FUSEE, jetee, LES_FIGURES, rebond } from './figures'
import { Filee } from './filee'
import { SautCalcule } from './saut-calcule'
import type { VueDuDeuxieme } from './vue'

/** Ses jambes rejoignent un nouveau geste les premières ; son buste, ses bras puis ses mains le font un peu après, et jamais d'un bloc. */
const MELANGE: Melange = { justes: true }
/** Ce que la vitesse et le poids font à son corps : voir `vivant.ts`. */
const VIVACITE: Vivacite = { vitesse: 1, amorti: 1, souffle: 1, tete: 1, regard: 1 }
/** Sur ses pieds, sa tête et ses bras suivent son corps avec un rien de retard : de cette part de ce qu'ils font en vol. */
const [TETE_SUIT, BRAS_SUIVENT] = [0.3, 0.22]

/** Ce que sa route change à sa charge : lancée elle s'allonge, en virage une main descend vers le sol, et elle dérape pour repartir dans l'autre sens. */
const EN_ROUTE = ['File a fond', 'File virage', cote('File virage', true)] as const
const SIENNES = [...GESTES_DE_CHOC, ...SES_ATTENTES, ...LES_FIGURES, 'File', ...EN_ROUTE, 'File derape', 'File au mur', 'Pied au mur', cote('Pied au mur', true), 'Passe', cote('Passe', true), 'Retombe', cote('Retombe', true)]
/** Son éclipse : le geste d'origine, pieds au sol et paumes vers l'arrière. Dessinée dans Blender (`eclipse-poses`). */
const ECLIPSE = 'Eclipse dessinee'
const MAIN = new THREE.Vector3()
/** Ses nouveaux coups et leur garde n'existent que d'un côté. */
const [TIR_DROIT, TIR_GAUCHE, TIR_CHARGE, CHARGE_EN_L_AIR] = ['Boxe tir droit', 'Boxe tir gauche', 'Boxe tir charge', "Boxe tir charge en l'air"]
const QUI_DANSENT: ReadonlySet<string> = new Set([...GESTES_DE_DANSE, ...GESTES_DE_CHARGE])
const DE_BOXE = [...GESTES_DE_DANSE, ...GESTES_DE_CHARGE, ...GESTES_DE_BOXE, ...GESTES_EN_VOL, ...GESTES_L1, GARDE_DE_BOXE, TIR_DROIT, TIR_GAUCHE, TIR_CHARGE, CHARGE_EN_L_AIR]
const DE_COMBAT = [...[...TOUS_LES_COUPS, ...TOUTES_LES_ESQUIVES, GRANDE_VRILLE, ...SCENES.poings, ...SCENES.pieds].map(({ nom }) => nom), 'Garde de rue', 'Bond de rue', 'Garde fermee', 'Garde avance', 'Garde encaisse', 'Tir', 'Tir charge', ECLIPSE, 'Arrete une voiture', 'Creve le moteur', 'Retient une voiture', 'Frappe le flanc'].flatMap((nom) => [nom, cote(nom, true)])
/** D'un coup au suivant, elle ne s'arrête pas : le premier s'efface en ce temps-là. Elle entre dans le premier un peu plus doucement, et se remet en garde en celui-ci. Une esquive l'arrache à ce qu'elle faisait en ce dernier. En secondes. */
const [D_UN_COUP_A_L_AUTRE, SE_BAT, SE_REMET, S_ARRACHE] = [0.12, 0.1, 0.2, 0.07]
/** Ses nouveaux coups s'enchaînent déjà d'une pose à l'autre : un raccord plus long les ramollirait. Et elle se remet en garde en souplesse. En secondes. */
const [BOXE_DEPUIS, ENTRE_EN_BOXE, SE_REMET_EN_BOXE] = [0.06, 0.08, 0.28]
/** Une esquive dessinée n'a qu'une pose : elle y va d'un trait, sans claquer. En secondes. */
const S_Y_JETTE = 0.13
/** Le temps d'une transition entre la marche et la course, et celui, plus posé, de son retour à l'attente, en secondes. */
const [PAS_A_PAS, RETOUR] = [0.24, 0.6]
/**
 * Son freinage, joué une fois quand on lâche la direction : elle plante, bloque, puis se relève sur place.
 * Il se dose sur son élan : rien à la moitié de sa croisière, léger à sa croisière, tout entier à sa vitesse lancée (voir `palier`). Repartir, sauter ou frapper le coupe.
 */
const FREINAGE = 'Freinage'
const SANS_FREINAGE = 0.5
/** Un freinage léger finit plus tôt : elle se relève à partir de cette part du geste. */
const FREINAGE_COURT = 0.55
/** Pendant un coup, il reste cette part de ce que la vitesse et les autres font à son corps. Jamais sur ce qui frappe. */
const PENDANT_UN_COUP = 0.3
/** Le fondu pendant le freinage, assez court pour que l'arrêt reste franc, et le temps que met sa fin à s'effacer. En secondes. */
const [FRANC, FINIT_DE_FREINER] = [0.08, 0.15]
/** Elle peut lâcher la direction à n'importe quel moment de sa foulée : ses jambes ont ce temps-là pour aller se planter, en secondes. */
const PLANTE = 0.17
/** Au départ, elle prend l'allure qu'elle aura dans ce temps-là, en secondes. */
const SE_LANCE = 0.12
/** Une course ne se joue pas plus lentement que ça : elle fait de plus petits pas. */
const AU_RALENTI = 0.82
/** Elle pose la main sur la hanche, et l'en retire, à cette vivacité. */
const SE_DEHANCHE = 3.2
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
/** Sans rien qui l'attende, elle laisse là une figure, un rebond, ou son super saut : la suite de sa courbe l'emporte. */
const PLANE_DES = { figure: FILEE, rebond: 0.74, fusee: 0.45 }
/** Son super saut : elle est toute droite dès ce moment-là, ce temps-là après l'explosion, en secondes. Elle s'ouvre à mesure que son élan s'épuise, de cette part de sa vitesse à celle-ci. */
const [FLECHE, SE_DRESSE, S_OUVRE, OUVERTE] = [0.13, 0.12, [0.88, 0.12], 0.8] as const
/** Ceux d'un rebond : ses mains touchent le bord, l'explosion la frappe, et elle en part. Ses mains le tiennent ce temps-là avant d'y être, en secondes. */
const [MAINS_POSEES, BAM, REPART] = [0.2, 0.33, 0.36]
const ATTRAPE = 0.045
/** Ses mains, ou ses pieds, mettent au moins ce temps-là à se poser, même quand Espace tombe au tout dernier moment : elle finit alors sur le bord. En secondes. */
const S_Y_POSE = 0.14
/** Ses figures où ce sont ses mains qui la repoussent : dessinées jusqu'au bout, rien ne les coupe au moment où elles poussent. */
const SUR_SES_MAINS = /^(Renvoi|Roue)/
/** Sur le bord, ses mains se posent à cette distance devant elle, et de chaque côté. En mètres. */
const [DEVANT_ELLE, DE_COTE] = [0.46, 0.2]
/** Une explosion la prend d'un coup : le geste d'avant s'efface en ce temps-là, en secondes. Un geste qui en suit un autre met plus longtemps. */
const [CLAQUE, ENCHAINE] = [0.08, 0.14]
/** Un départ : elle s'y ramasse en ce temps-là, en secondes, jusqu'à cette part du geste, puis s'ouvre à ce rythme : sa pose reste le temps qu'on la voie. */
const [SE_RAMASSE, PRETE, S_OUVRE_EN] = [0.08, 0.17, 0.72] as const
/** Le demi-tour d'un départ vers l'arrière, et celui d'un bord qu'elle prend des deux pieds : entre ces moments du geste. */
const [PIVOTE, SE_RETOURNE_AU_BORD] = [[0.08, 0.75], [0.01, 0.18]] as const
/** Elle se jette au sol en ce temps-là, et sort de sa charge en celui-ci, en secondes. */
const [S_ASSIED, SORT_DE_CHARGE] = [0.22, 0.34]
/** En charge, elle passe d'une pose à l'autre en ce temps-là, en secondes. Et une explosion plus forte que les autres la secoue de tant, en m/s. */
const [GLISSE, SECOUE] = [0.22, 7]
/** En vol, rien ne la porte que ses mains : tout son corps bouge tant de fois plus vite, et leurs coups la secouent tant de fois plus. */
const [PLUS_VIF, PLUS_SECOUEE] = [2.2, 1.9]
/** Une explosion lui fait faire un tour entier en ce temps-là, au plus. Elle a fini un peu avant le bord, et ne commence pas s'il lui en faut moins que ça. En secondes. */
const [TOUT_LE_TOUR, AVANT_LE_BORD, ASSEZ_DE_TEMPS] = [0.62, 0.06, 0.2]
/** Elle arrive plus tôt que prévu : elle finit son tour en ce temps-là, en secondes. */
const FINIT_VITE = 0.14
/** Avec de l'air sous elle, il finit sans être bousculé, en ce temps-là. */
const FINIT_EN_L_AIR = 0.28
/** En vol libre, rien ne la presse : il dure un peu plus, en secondes. */
const EN_LIBERTE = 0.8
/** Un peu avant le sol, elle laisse son geste pour tendre les jambes. S'il est plus proche que ce second temps-là après une explosion, ou que ce troisième après un saut, elle se reçoit tout de suite. En secondes. */
const [VA_TOUCHER, TOUT_PRES, ASSEZ_HAUT] = [0.12, 0.55, 0.35]
/** Elle passe le haut de sa courbe entre ces deux vitesses, vers le haut puis vers le bas, en m/s, et jamais moins vite que ça, en parts de ce geste par seconde : tout en haut, elle ne pèse plus rien, mais ne s'arrête pas. Un saut sans explosion garde d'abord le geste de tout le monde : jusqu'à cette vitesse-là. */
const [PASSE, LANCE] = [[16, -20], 5] as const
const AU_MOINS = 0.55
/** Elle repart du pied qui était devant : où en est alors sa course, de 0 à 1. */
const [PIED_GAUCHE, PIED_DROIT] = [0.1, 0.6]
/** Ses poses de vol se dosent déjà en douceur : elles n'attendent pas un fondu de plus. En secondes. */
const DEJA_DOUX = 0.03
const REDEVIENT_LOURD = 0.28
/** Reprise en pleine chute, sa vrille dure ça, du bras qui s'arme à la fin du tour, en secondes. */
const ROULE_EN = 0.76
/** Elle reprend son vol en tombant plus vite que ça, en m/s : elle roule. Et si elle tombait à cette vitesse-là juste avant, même cassée d'un coup. */
const [ROULE_EN_TOMBANT, TOMBAIT_A] = [-11, -14]
/** Son vol lâché en montant au moins à cette vitesse, avec ce temps-là devant elle : rien ne la freine, elle file sur son élan. Presque au sommet, à cette vitesse, elle se renverse dans un salto arrière de cette durée. Il ne la remet pas debout : entre ces deux moments du tour, il s'arrête la tête en bas, et elle plonge ainsi jusqu'à ce temps-là du sol, où elle se redresse. Si elle va rouler, elle garde la tête en bas jusqu'au second. En m/s et en secondes. */
const SUR_SON_ELAN = { monte: 6, libre: 1.4, sommet: 3.5, salto: 0.85, sol: 0.75 } as const
/** Lâchée alors que sa vitesse est verticale d'au moins cette part, elle filait tout droit vers le ciel : elle finit en salto arrière. Sinon, elle retombe à plat. */
const TOUT_DROIT = 0.9
/** Entre deux gestes sans explosion, elle passe de l'un à l'autre en ce temps-là, en secondes. */
const PLANE = 0.24
/** La durée pour laquelle sa roulade est écrite, en secondes. */
const DUREE_ORDINAIRE = 0.36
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
const A_PIED = ['course', 'demi-tour', 'accroupi']
const SAUTE = ['saut', 'saut lâché', 'second saut']
/** Ceux où elle entre d'un geste vif, en gardant l'élan du précédent. */
const FILE = [...EN_CHARGE, 'vol']
/** Face au mur, elle s'en écarte un peu : ses genoux ont besoin de place. Plus encore quand elle y pose le pied. Le long, elle penche vers le vide, en radians. */
const [ECART, ECART_DU_PIED, PENCHE] = [0.42, 0.32, 0.55]
/** Une explosion peut la tourner d'un coup vers ailleurs, d'au moins cet angle en une image, en radians : son corps suit très vite, mais sans sauter. */
const [RETOURNEE, SE_TOURNE] = [0.4, 24]
/** Aucun pas ne la tourne aussi vite que ça, en radians par seconde : au-delà, c'est une explosion. */
const PLUS_VITE_QU_UN_PAS = 30
/** En vol, elle se penche en avant d'autant, en radians, et tout son corps suit la pente de sa route : de cette part en montant, et de celle-ci en plongeant, la tête la première. Et elle se couche plus encore dans ses virages : de tant par radian par seconde, et au plus de tant, en radians. */
const [EN_AVANT, EN_MONTANT, EN_PLONGEANT, SE_COUCHE, COUCHEE] = [0.36, 0.95, 1.05, 0.17, 0.62]
const DU_BRAS = /^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)/
const DU_BUSTE = /^(dos|torse|epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce)/
/** Sa charge en course, par-dessus ses jambes : ses bras la prennent en entier, son dos de moins en moins vers le bassin, qui reste à la course. */
const PART_DE_CHARGE: readonly (readonly [RegExp, number])[] = [[/^(epaule|bras|deltoide|avantbras|main|doigts|bouts|pouce|index|majeur|annulaire|petit)/, 1], [/^torse$/, 0.6], [/^dos$/, 0.3], [/^(cou|tete)$/, 0.35]]
/** De combien un choc au sol l'écrase encore : ses réceptions plient déjà les jambes. Et de combien son corps traîne derrière son élan, dans un saut. */
const [S_ECRASE, TRAINE] = [0.45, 0.6]
/** Sous cette vitesse, en m/s, c'est tout son corps qui jette la petite. Elle y entre en ce temps-là, en secondes. */
const [A_L_ARRET, SE_JETTE_UNE] = [1.5, 0.06]
/** Quand elle se bat, sa tête, son dos et ses bras traînent, dépassent, et reviennent : de cette part, et tant de fois plus vite qu'en vol. Ce qui frappe traîne moins : il doit toucher juste. Ses jambes, elles, tiennent le sol. */
const [SE_BALANCE, FRAPPE_JUSTE, PLUS_SEC] = [0.85, 0.35, 1.7]
const PARTOUT: readonly Partout[] = ['tronc', 'brasG', 'brasD', 'jambeG', 'jambeD']

/** Elle passe de ce qu'elle faisait au geste qui l'éclipse, en ce temps-là. En secondes. */
const S_ARMER = 0.12

/** Elle monte ou descend, face au mur. Sinon, elle file le long. */
const faceAuMur = ({ appui }: VueDuDeuxieme): boolean => Math.abs(Math.cos(appui.angle)) > 0.6

/** Ce qu'une explosion lui fait faire, et où elle en est, de 0 à 1. */
interface Geste {
  readonly figure: Figure
  place: number
}

/** Ses gestes : ceux de tout le monde, et ceux où ses explosions la jettent. */
export class GestesDuDeuxieme extends Gestes {
  /** Ce qui claque dans ses mains à cette image, quand elle s'occupe. */
  readonly claquements: Claquement[] = []
  /** La main qui vient de la lancer en vrille, à cette image : 1 la gauche, -1 la droite. Null : aucune. */
  lanceuse: 1 | -1 | null = null
  private readonly lanceVrille = new LanceLaVrille()
  private readonly attentes = new Attentes()
  private aPied = false
  /** Le geste qui finit dit lui-même où reprend sa course. */
  private phaseDite = false
  /** Sa vitesse tant qu'elle pousse, et le freinage en cours : depuis quand, et à quel point il se voit. */
  private elanAvant = 0
  private freinage: { depuis: number; poids: number } | null = null
  /** Faux si elle a ses anciens gestes : elle freine alors comme avant. */
  private readonly aSonFreinage: boolean
  private readonly appuis: Appuis
  private readonly foulee: Foulee
  /** Son vol, calculé à partir de quelques poses. Et s'il l'a été à cette image. */
  private readonly poses: PosesDeVol
  private enPoses = false
  /** Sa vitesse verticale à l'image d'avant, en m/s. */
  private tombait = 0
  private volait = false
  private readonly vivant: Vivant
  private reglages: Reglages | null = null
  private readonly decalages: Record<string, number> = {}
  /** Elle courait déjà à l'image d'avant, et la vitesse qu'elle avait. */
  private couraitDeja = false
  private vitesseAvant = 0
  private elanVu = 0
  private readonly reprise: Reprise
  private readonly buste: Buste
  private pasDeTemps = 0
  private etaitPosee = false
  private mouvementAvant = 'course'
  /** De 0 à 1 : à quel point un de ses pieds doit toucher le sol. */
  private appui = 1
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
  /** Ses mains, ou l'une d'elles, sont sur le bord. */
  private tientLeBord = false
  /** Le renvoi que montre son geste. */
  private renvoiMontre: GenreDeRenvoi | null = null
  /** Elle tombe comme le joueur le veut, encore loin du sol. */
  private tombe = false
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
  /** Son vol lâché en montant, elle file encore sur son élan. `tourne` : depuis le début de son salto, en secondes, ou null avant. */
  private file: { tourne: number | null; readonly droite: boolean } | null = null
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
  /** Ses pieds se posent contre le bord : elle regarde déjà vers où elle repart. */
  private seRetourne = false
  /** Son départ, dessiné : depuis quand, en secondes, la pente pour laquelle il l'est, et ce qui la fera tourner ensuite. */
  private part: { readonly nom: string; readonly pente: number; readonly salto: number; readonly vrille: number; dos: number; age: number } | null = null
  /** La pente où l'explosion la jette, en radians, et la vitesse où son super saut l'a prise, en m/s. */
  private pente = 0
  private decollage = 1
  private capAvant = 0
  private readonly pivote = new Pivot()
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
  private jetait = false
  /** De 0 à 1 : à quel point tout son corps vit autour de sa pose. Et sa vitesse à l'image d'avant. */
  private readonly vie: Vie = { tronc: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 }
  private readonly allure = new THREE.Vector3()

  /** Ses quatre sauts faits dans Blender, s'ils sont là, et le geste qu'ils montrent. */
  private readonly sauts: ArbreDeSaut | null
  private readonly charges: Readonly<Record<string, Calque>> = {}
  private derniereCharge: { readonly nom: string; readonly place: number } | null = null
  private readonly enLAir: CorpsEnLAir
  private readonly epaules: EpaulesEnMontee
  private readonly liant: Liant
  private readonly petitsCoups: PetitsCoups
  private readonly plongee: Plongee
  private readonly roulade: Roulade
  /** Elle se ramasse avec ses genoux : son corps ne s'écrase presque plus. */
  protected override readonly compression = 0.04
  private readonly calcule: SautCalcule
  /** Sa forme de base neutre, et de combien elle a posé la main sur la hanche à la place. */
  private readonly debout: Debout
  private readonly hanche = new Ressort()
  private poseLaMain = false
  private jetEnBoxe = false
  private readonly pieds: readonly [THREE.Object3D, THREE.Object3D]
  private sautMontre: string | null = null
  private readonly aDoigts: readonly string[]
  /** Ceux dont les mains sont dessinées, et que ce perso a. */
  private readonly etiquetes: readonly string[]
  private readonly vivantes = new MainsVivantes()
  private readonly poignets: Poignets
  private readonly osDesMains: Readonly<Record<'G' | 'D', THREE.Object3D>>
  private readonly deBase: readonly string[]

  constructor(perso: Perso) {
    const natifs = perso.moule.animations.has(GESTES_DE_SAUT[0]!)
    super(perso, [...SIENNES, ...DE_COMBAT, ...(perso.moule.animations.has(FREINAGE) ? [FREINAGE] : []), ...(natifs ? GESTES_DE_SAUT : []), ...COPIES, ...DESSINEES, ...DE_BOXE], undefined, MELANGE)
    this.sauts = natifs ? new ArbreDeSaut((nom) => this.piste(nom).duree) : null
    this.aDoigts = natifs ? [...GESTES_DE_SAUT, ...DESSINEES, ...DU_R1, ...ESQUIVES.flatMap(({ nom }) => [nom, cote(nom, true)]), ECLIPSE, 'Sprint'] : []
    this.etiquetes = Object.keys(MAINS_DESSINEES).filter((nom) => perso.moule.animations.has(nom))
    this.deBase = Debout.GESTES.filter((nom) => (nom === FREINAGE ? perso.moule.animations.has(FREINAGE) : natifs && GESTES_DE_SAUT.includes(nom)))
    this.aSonFreinage = perso.moule.animations.has(FREINAGE)
    this.armer = new Calque(perso, 'Se charge', (os) => DU_BRAS.test(os))
    if (natifs) this.charges = Object.fromEntries(Object.values(CHARGE).map((nom) => [nom, new Calque(perso, nom, (os) => PART_DE_CHARGE.find(([quoi]) => quoi.test(os))?.[1] ?? 0)]))
    this.enLAir = new CorpsEnLAir(perso)
    this.epaules = new EpaulesEnMontee(perso)
    this.liant = new Liant(perso)
    this.petitsCoups = new PetitsCoups(perso)
    this.plongee = new Plongee(perso)
    this.roulade = new Roulade(perso)
    this.calcule = new SautCalcule(perso)
    this.debout = new Debout(perso)
    this.pieds = [perso.os('piedG'), perso.os('piedD')]
    this.poignets = new Poignets(perso)
    this.osDesMains = { G: perso.os('mainG'), D: perso.os('mainD') }
    this.jets = [TIR_DROIT, TIR_GAUCHE, 'Tir', cote('Tir', true)].map((nom) => new Calque(perso, nom, (os) => DU_BUSTE.test(os)))
    this.souple = new CorpsSouple(perso)
    this.appuis = new Appuis(perso)
    this.foulee = new Foulee(perso)
    this.poses = new PosesDeVol(perso.moule)
    this.vivant = new Vivant(perso, VIVACITE, this.temoins)
    this.reprise = new Reprise(perso)
    this.buste = new Buste(perso)
    this.bras = new Bras(perso)
  }

  /** Le réglage de ce que le jeu ajoute à ses gestes : 1 au départ. */
  private get vif(): number {
    return (this.reglages?.perso.vivant ?? 100) / 100
  }

  /** De 0 à 1 : de combien elle est dans ses nouveaux coups, ou leur garde. */
  private get enBoxe(): number {
    return Math.min(1, DE_BOXE.reduce((part, nom) => part + Math.max(0, this.piste(nom).part.valeur), 0))
  }

  /** Ses mains vivantes : en combat, le jeu les ouvre et les serre. Ailleurs, seulement autour de ses explosions, ou celle qui tire. */
  get mainsAuJeu(): Readonly<Record<'G' | 'D', MainAuJeu>> {
    const { enBoxe, vivantes, dernierJet, partDuJet } = this
    const main = (c: 'G' | 'D') => ({ prend: Math.max(enBoxe, dernierJet && dernierJet.aGauche === (c === 'G') && this.jetEnBoxe ? partDuJet : 0, vivantes[c].prend), forme: vivantes[c].forme })
    return { G: main('G'), D: main('D') }
  }

  /** De 0 à 1, pour chaque main : à quel point ses doigts sont ceux posés dans Blender, que le jeu ne doit pas refaire. */
  get doigtsNatifs(): Readonly<Record<'G' | 'D', number>> {
    const { G, D } = this.mainsAuJeu
    const main = (c: 'G' | 'D', prend: number) =>
      Math.min(1, this.doigtsDeplacement * (1 - prend) + this.etiquetes.reduce((part, nom) => part + Math.max(0, this.piste(nom).part.valeur) * partDessinee(c, nom, this.piste(nom).place, this.piste(nom).duree), 0))
    return { G: main('G', G.prend), D: main('D', D.prend) }
  }

  /** Ses déplacements ont gardé la main qu'ils avaient. */
  private get doigtsDeplacement(): number {
    return Math.min(1, (this.sauts ? this.arme : 0) + this.aDoigts.reduce((part, nom) => part + Math.max(0, this.piste(nom).part.valeur), 0))
  }

  override reagir(evenement: Evenement, vue: VueDuDeuxieme): void {
    this.sauts?.signal(evenement, vue, this.phase, this.gaucheDevant(vue))
    super.reagir(evenement, vue)
    if (evenement.nom === 'reception' && this.sauts?.actif) this.vitesseTasse *= S_ECRASE
    if (evenement.nom === 'roulade' || (evenement.nom === 'reception' && evenement.amortie)) this.roulade.partir()
    if (evenement.nom === 'reception' && !evenement.amortie && this.reglages) this.vivant.recevoir(evenement.choc, this.reglages)
    if (evenement.nom === 'retour') {
      this.vivant.oublier()
      this.poses.oublier()
      this.appuis.oublier()
      this.geste = this.plongeon = this.dosAuVol = null
      this.lancee = this.filait = this.plane = false
      this.file = null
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
      this.sautMontre = this.derniereCharge = null
      this.enLAir.oublier()
      this.epaules.oublier()
      this.petitsCoups.oublier()
      this.plongee.oublier()
      this.roulade.oublier()
      this.calcule.oublier()
      this.debout.oublier()
      this.hanche.poser(0)
      this.vivantes.oublier()
    }
    if (evenement.nom === 'second saut' || evenement.nom === 'saut') this.geste = null
    // Celui qu'elle vise est de côté, ou ses jambes font autre chose : son bras se tend vers lui, où que regarde son corps.
    if (evenement.nom === 'tir' && !evenement.gros && evenement.main !== 0) {
      const ecart = Math.abs(angleCourt(Math.atan2(evenement.dx, evenement.dz) - vue.cap))
      if (ecart > 0.35 || !this.tirait) this.bras.viser(evenement.main, { x: evenement.dx, y: evenement.dy, z: evenement.dz })
    }
    if (evenement.nom !== 'explosion' && evenement.nom !== 'prête') return
    if (evenement.nom === 'explosion') this.vivantes.pousser(mainsQuiExplosent(evenement, vue), evenement.force)
    else this.vivantes.ramasser()
    const { dx, dy, dz } = evenement
    const { genre, force } = evenement.nom === 'prête' ? { genre: 'propulsion', force: 1 } : evenement
    // Elle s'y était ramassée : son départ est déjà commencé.
    if (evenement.nom === 'explosion' && genre === 'propulsion') return this.poses.pousser()
    if (genre === 'super saut') {
      this.decollage = Math.max(1, vue.vy)
      if (this.mouvementAvant === 'charge' && this.sauts && vue.airCalcule) this.calcule.decoller()
      this.poses.pousser()
      // Son saut chargé a ses propres gestes.
      if (!this.sauts?.actif) this.prendre(FUSEE)
    } else if (genre === 'propulsion' || genre === 'bout') {
      this.pente = Math.asin(borner(dy, -1, 1))
      this.vitesseTasse += 1.6
      const tourne = angleCourt(vue.cap - this.capAvant - this.pivot)
      this.droite = !this.droite
      this.prendre(jetee(vue.duree ?? 1, tourne, this.droite, this.pente))
      const { salto = 0, vrille = 0 } = this.geste!.figure
      if (this.volCalcule && genre === 'propulsion') {
        // Son départ est dessiné. Ce qui la fait tourner attend qu'il soit fini, et seulement s'il part à plat : les autres sont déjà une figure.
        // Vers un bord plus bas, elle part d'abord à plat : c'est lui qu'elle vise qui compte.
        const { vise, duree } = vue
        const versLui = vise && duree !== null ? Math.atan2(vise.piedsY - vue.y, Math.hypot(vise.x - vue.x, vise.z - vue.z)) : this.pente
        const comment = depart(this.aPied, this.vitesseAvant, tourne, versLui < 0 ? Math.min(versLui, this.pente) : this.pente, this.droite)
        const aPlat = /^Depart (arret|course|air)/.test(comment.nom)
        this.part = { ...comment, salto: aPlat ? salto : 0, vrille: aPlat ? vrille : 0, dos: 0, age: 0 }
        this.animations.couper(SE_RAMASSE)
        if (comment.nom.startsWith('Depart derriere')) {
          this.assiette.tourner(angleCourt(vue.cap - this.capAvant))
          this.part.dos = -tourne
          this.capAvant = vue.cap
        }
        this.poses.pousser()
        return
      }
      if (this.geste!.figure.nom.startsWith('Volte')) {
        this.dosAuVol = -tourne
        this.assiette.tourner(angleCourt(vue.cap - this.capAvant))
        this.capAvant = vue.cap
      }
      this.poses.pousser()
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
    const deja = salto.tourne || vrille.tourne || this.lanceVrille.prepare || this.geste?.figure.nom.startsWith('Volte') === true
    if (autre === undefined && !deja) this.emporter(vue, 0, main === -1 ? 1 : -1, true)
  }

  /** L'explosion la fait tourner, tant qu'elle vole : elle a fini juste avant d'arriver. */
  private emporter(vue: VueDuDeuxieme, salto: number, vrille: number, dUneMain = false): void {
    const temps = vue.reste === null ? Math.min(EN_LIBERTE, vue.retombeDans) : Math.min(TOUT_LE_TOUR, vue.reste - AVANT_LE_BORD)
    if (temps < ASSEZ_DE_TEMPS) return
    if (salto) this.assiette.salto.lancer(salto, temps)
    if (!vrille) return
    // Une main vient déjà de la pousser, ou ses gestes sont dessinés : elle part tout de suite.
    if (dUneMain || !this.volCalcule) this.assiette.vrille.lancer(vrille, temps)
    else this.lanceVrille.lancer(vrille, temps)
  }

  private prendre(figure: Figure, place = 0, fondu = CLAQUE): void {
    this.geste = { figure, place }
    this.plongeon = this.dosAuVol = this.part = null
    this.animations.couper(fondu)
  }

  override avancer(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    this.buste.retirer()
    this.pasDeTemps = dt
    this.reglages = reglages
    super.avancer(vue, reglages, dt)
    this.buste.ajouter(this.aPied && vue.auSol && !this.freinage, vue.vitesse, dt)
    this.foulee.retenir(dt)
    if (!this.aPied) this.couraitDeja = false
  }

  protected override choisir(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    const { mouvement } = vue
    const mouvementAvant = this.mouvementAvant
    this.mouvementAvant = mouvement
    this.volait = this.enPoses
    this.enPoses = false
    this.changerDeVol(mouvement, mouvementAvant, vue)
    if (mouvement !== mouvementAvant && mouvement === 'glissade') this.animations.couper(S_ASSIED)
    if (EN_CHARGE.includes(mouvementAvant) && mouvement === 'course') {
      this.animations.couper(SORT_DE_CHARGE)
      // Trop vite pour qu'un pied se pose : sa foulée reprend en l'air.
      this.phaseDite = true
    }
    this.claquements.length = 0
    this.lanceuse = null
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
    this.suivreSonElan(vue, dt)
    if (this.prendreUnChoc(vue) || this.seBattre(vue, dt) || this.sEclipser(vue) || this.arreterUneVoiture(vue) || this.tirer(vue)) {
      this.sauts?.oublier()
      this.sautMontre = null
      return
    }
    if (this.sauter(vue, dt)) return
    if ((mouvement === 'roulade' || this.roulade.part) && this.sauts) {
      // Tout son corps est calculé par-dessus : il ne lui faut dessous que ses mains et ses habits.
      this.lancee = this.plane = false
      this.faire('Saut guide reception', 0.1)
      return
    }
    const file = FILE.includes(mouvement)
    const enLAir = !vue.auSol && EN_L_AIR.includes(mouvement)
    this.lancee = !vue.auSol && (this.geste !== null || file || (this.lancee && enLAir))
    this.rebondir(vue)
    if (file !== this.filait && this.lancee) this.animations.couper(file ? ENCHAINE : PLANE)
    this.filait = file
    if (this.geste) {
      const libre = vue.reste === null && vue.frappe === null && this.plongeon === null
      const { place, figure: { nom } } = this.geste
      const finie = libre && place >= (nom === FUSEE.nom ? PLANE_DES.fusee : mouvement === 'arc' ? PLANE_DES.rebond : PLANE_DES.figure)
      if (!this.enParkour && enLAir && (!finie || this.part) && !(libre && vue.avantLeSol < VA_TOUCHER)) {
        this.continuer(this.geste, vue, dt)
        return
      }
      // Elle garde l'élan de son geste : rien ne s'arrête d'un coup.
      this.animations.couper(finie ? PLANE : ENCHAINE)
      this.part = null
      this.geste = this.plongeon = this.dosAuVol = null
      this.plane = false
    }
    if (this.volCalcule && enLAir && (this.poses.sArrete || this.file !== null || this.tombe) && vue.retombeDans > VA_TOUCHER && !this.enParkour) {
      this.passe = 0
      this.poserEnVol(vue, dt)
      return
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
      // Elle ne plonge jamais vers le sol : même pour rouler, ses pieds arrivent d'abord. Voir `roulade.ts`.
      const { vaRouler } = vue
      vue.vaRouler = false
      super.choisir(vue, reglages, dt)
      vue.vaRouler = vaRouler
    }
  }

  /** Ses sauts faits dans Blender passent avant ses anciens gestes. */
  private sauter(vue: VueDuDeuxieme, dt: number): boolean {
    const { sauts } = this
    if (!sauts) return false
    this.suivreSaChute(vue)
    const arrete = this.volCalcule && (this.poses.sArrete || this.file !== null || this.tombe) && !vue.auSol && vue.retombeDans > VA_TOUCHER
    const ailleurs = arrete || this.enParkour || this.geste !== null || vue.appuyee !== null || vue.remise !== null || ['vol', 'charge murale', 'rebond', 'arc', 'propulsion', 'vers un bord', 'glissade', 'roulade'].includes(vue.mouvement)
    sauts.calcule = vue.airCalcule
    if (this.reglages) {
      sauts.ordinaire = chocDUnSaut(this.reglages.saut)
      sauts.releve = (this.reglages.perso.releve ?? 100) / 100
    }
    if (ailleurs) sauts.oublier()
    const image = ailleurs ? null : sauts.jouer(vue, dt, this.gaucheDevant(vue))
    const reprise = sauts.finir()
    if (!image) {
      if (this.sautMontre !== null) this.animations.couper(ENCHAINE)
      this.sautMontre = null
      if (reprise !== null) {
        this.phase = reprise
        this.phaseDite = true
      }
      return false
    }
    // Du vol à la chute, tout son corps change : il lui faut plus de temps que d'un saut à l'autre.
    if (image.nom !== this.sautMontre) this.animations.couper(this.volait ? Math.max(image.fondu, REDEVIENT_LOURD) : image.fondu)
    this.sautMontre = image.nom
    this.faire(image.nom, image.place)
    if (image.vers) {
      this.piste(image.vers.nom).place = 0
      this.animations.remplacer(image.vers.nom, image.vers.part)
    }
    this.lancee = this.plane = false
    // Ses poses de départ s'étirent déjà d'elles-mêmes. Au sol, le choc la tasse encore, selon sa force.
    if (vue.mouvement === 'accroupi' || sauts.enLAir) this.vitesseTasse = 0
    return true
  }

  /** Dans la pose affichée, son pied gauche est devant le droit. */
  private gaucheDevant(vue: VueDuDeuxieme): boolean {
    const cap = vue.cap + this.pivot
    const [g, d] = this.pieds.map(({ matrixWorld: { elements } }) => elements[12]! * Math.sin(cap) + elements[14]! * Math.cos(cap)) as [number, number]
    return g > d
  }

  /** Ce que sa charge pose sur le haut de son corps, tant qu'elle court. */
  private seCharger(): void {
    const charge = this.sauts?.chargeMontree
    if (charge) this.derniereCharge = charge
    if (this.arme > 0.01 && this.derniereCharge) this.charges[this.derniereCharge.nom]!.poser(this.derniereCharge.place, this.arme)
  }

  /** De combien elle est dans son attente de base : la main sur la taille prend alors sa forme dessinée. */
  get mainPosee(): number {
    return Math.max(0, Math.min(1, this.piste('Repos').part.valeur + this.piste(ATTENTE).part.valeur)) * (1 - this.debout.poids)
  }

  private get neutre(): boolean {
    return (this.reglages?.perso.debout ?? 0) === 0
  }

  /** Sa forme de base : neutre, sauf quand elle pose la main sur la hanche pour passer le temps. */
  private seTenirDroite(dt: number): void {
    const part = (nom: string) => Math.max(0, this.piste(nom).part.valeur)
    let base = part('Repos') + part(ATTENTE)
    for (const nom of this.deBase) base += part(nom) * Debout.dans(nom, this.piste(nom).place)
    if (this.tranquille || base < 0.05) this.hanche.avancer(this.tranquille && this.poseLaMain ? 1 : 0, SE_DEHANCHE, dt)
    this.debout.avancer(this.neutre ? Math.min(1, base) * (1 - this.hanche.valeur) : 0, this.vif, dt)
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
    this.attentes.neutre = this.neutre
    const fait = this.attentes.avancer(dt, (nom) => this.piste(nom).duree, (claquement) => this.claquements.push(claquement))
    this.poseLaMain = fait?.nom === ATTENTE
    if (!fait || this.poseLaMain) {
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
    this.faire(ECLIPSE, eclipse.phase === 'arme' ? eclipse.place : 1)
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
  private tirer({ visee, jet, retour, auSol, vitesse, boxe }: VueDuDeuxieme): boolean {
    const avant = this.tirait
    const campee = visee !== null && visee.pied === null
    const entier = campee || retour !== null || (jet !== null && auSol && vitesse < A_L_ARRET)
    this.tirait = entier
    if (!entier) {
      if (avant) this.animations.couper(SE_REMET)
      return false
    }
    if (!avant) this.animations.couper(campee ? SE_BAT : SE_JETTE_UNE)
    this.geste = this.plongeon = this.dosAuVol = null
    this.lancee = this.plane = false
    // Elle se ramasse vite, puis de moins en moins.
    // Un bras saisi : la paume posée dessus, puis tout son corps suit l'explosion qui part.
    if (retour) this.faire(cote('Tir', retour.aGauche), retour.age < AVANT_LE_RETOUR ? Math.min(0.5, (retour.age / Y_VA) * 0.5) : 0.5 + 0.5 * Math.min(1, (retour.age - AVANT_LE_RETOUR) / S_EN_REMET))
    else if (campee) this.faire(!boxe ? 'Tir charge' : auSol ? TIR_CHARGE : CHARGE_EN_L_AIR, visee.lachee === null ? 0.5 * (1 - (1 - visee.charge) ** 3) : 0.5 + 0.5 * visee.lachee)
    else this.faire(!boxe ? cote('Tir', jet!.aGauche) : jet!.aGauche ? TIR_GAUCHE : TIR_DROIT, jet!.place)
    return true
  }

  /** Lancée, elle jette la petite par-dessus sa course, ou son saut : le buste et les bras seulement. */
  private jeter({ jet, visee, boxe, cap }: VueDuDeuxieme, dt: number): void {
    this.jetEnBoxe = boxe
    const par_dessus = jet !== null && visee === null && !this.tirait
    if (jet && par_dessus) {
      // Il commence : son bras part devant, et sera tendu quand l'explosion naîtra.
      if (!this.jetait || jet.place < this.dernierJet!.place) this.bras.viser(jet.aGauche ? 1 : -1, { x: Math.sin(cap), y: 0, z: Math.cos(cap) }, PREVU)
      this.dernierJet = jet
    }
    this.jetait = par_dessus
    this.partDuJet = lisser(this.partDuJet, par_dessus ? 1 : 0, par_dessus ? 30 : 12, dt)
    const { dernierJet } = this
    if (!dernierJet || this.partDuJet < 0.02) return
    this.jets[(boxe ? 0 : 2) + (dernierJet.aGauche ? 1 : 0)]!.poser(dernierJet.place, this.partDuJet)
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

  /** D'un geste à l'autre sans rien casser : voir `Liant`. */
  private enchainer(): void {
    this.animations.couper(0)
    this.liant.lier()
  }

  /** Un coup, une esquive, un bond, ou sa garde. Vrai si elle se bat. */
  private seBattre(vue: VueDuDeuxieme, dt: number): boolean {
    const { coup, bond, esquive, vrille, renvoi, danse } = vue
    const avant = this.combat
    if (danse) {
      if (danse.nom !== avant) this.enchainer()
      this.combat = danse.nom
      this.geste = this.plongeon = this.dosAuVol = null
      this.lancee = this.plane = false
      this.faire(danse.nom, danse.place)
      return true
    }
    const dansait = avant !== null && QUI_DANSENT.has(avant)
    // Chaque coup finit armé de l'autre côté : sa garde aussi.
    // Elle jaillit ramassée, puis détone à bout portant.
    const [nom, aGauche, place] = renvoi ? (renvoi.age < BONDIT ? ['Bond de rue', false, renvoi.age / BONDIT] : ['Detonation', false, Math.min(1, 0.3 + 0.7 * ((renvoi.age - BONDIT) / RETOMBE))]) : vrille ? [GRANDE_VRILLE.nom, vrille.aDroite, vrille.place] : coup ? [coup.geste.nom, coup.aGauche && !coup.geste.boxe, coup.place] : esquive ? [esquive.geste.nom, esquive.aDroite, esquive.place] : bond ? ['Bond de rue', bond.aGauche, bond.place] : ['', false, 0]
    const encore = esquive !== null && esquive.place < this.evite
    this.evite = esquive?.place ?? 1
    if (renvoi || vrille || coup || esquive || bond) {
      this.combat = cote(nom, aGauche)
      if (coup && dansait && this.combat !== avant) this.enchainer()
      else if (this.combat !== avant || encore) this.animations.couper(esquive && ESQUIVES.includes(esquive.geste) ? S_Y_JETTE : esquive || vrille ? S_ARRACHE : coup?.geste.boxe ? (avant === null ? ENTRE_EN_BOXE : BOXE_DEPUIS) : avant === null ? SE_BAT : D_UN_COUP_A_L_AUTRE)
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
      this.combat = vue.boxe ? GARDE_DE_BOXE : 'Garde de rue'
      if (avant !== this.combat) this.animations.couper(vue.boxe ? SE_REMET_EN_BOXE : SE_REMET)
      this.tenir(vue.boxe ? GARDE_DE_BOXE : cote('Garde de rue', this.gardeAGauche), 0, dt)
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
    this.plane = lance && !vue.auSol && !this.enParkour && vue.retombeDans > tolere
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
  private filer(vue: VueDuDeuxieme, dt: number): void {
    const { derape, mouvement, vitesse } = vue
    if (mouvement === 'vol' && this.volCalcule) return this.poserEnVol(vue, dt)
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
    const retournee = Math.abs(saute) > Math.max(RETOURNEE, PLUS_VITE_QU_UN_PAS * dt)
    const aPied = vue.auSol && A_PIED.includes(mouvement) && !retournee && !this.combat
    if (aPied && dt > 0) {
      this.pivot = this.pivote.avancer(cap, true, dt)
      this.filee.avancer(0, 0, false, dt)
      return
    }
    // L'image peut tomber au milieu du pas où le jeu la retourne : le reste vient à la suivante.
    if (retournee) this.assiette.tourner(saute)
    if (this.dosAuVol !== null && retournee) this.dosAuVol = angleCourt(this.dosAuVol - saute)
    if (this.dosAuVol !== null && this.geste) this.pivot = this.dosAuVol * (1 - palier(...SE_RETOURNE, this.geste.place))
    else this.pivot = retournee ? angleCourt(this.pivot - saute) : lisser(this.pivot, 0, SE_TOURNE, dt)
    if (this.part?.dos) {
      if (retournee) this.part.dos = angleCourt(this.part.dos - saute)
      this.pivot = this.part.dos * (1 - palier(...PIVOTE, this.part.age / this.piste(this.part.nom).duree))
    }
    if (this.seRetourne) {
      // Le jeu la retourne d'un coup au bord : ce qu'il lui reste à tourner, elle le finit d'elle-même.
      if (this.plongeon === null || mouvement === 'arc' || retournee) this.seRetourne = false
      else {
        const tour = angleCourt(vue.repart - cap)
        const sens = vue.seRenvoie?.aGauche ? 1 : -1
        this.pivot = (tour * sens < 0 && Math.abs(tour) > 2 ? tour + sens * 2 * Math.PI : tour) * palier(...SE_RETOURNE_AU_BORD, this.geste?.place ?? this.posee)
      }
    }
    const tourne = (mouvement === 'charge' || mouvement === 'vol') && dt > 0 && !retournee && !vue.derape ? saute / dt : 0
    const deQuelCote = Math.sign(nx * Math.cos(cap) - nz * Math.sin(cap))
    const penche = mouvement === 'vol' ? -borner(tourne * SE_COUCHE, -COUCHEE, COUCHEE) : mouvement === 'charge murale' && !faceAuMur(vue) ? -PENCHE * deQuelCote : 0
    this.filee.avancer(tourne, penche, mouvement === 'vol', dt)
    this.pivote.avancer(cap, false, dt, this.pivot)
  }

  /** Espace est tombé au bon moment : elle quitte sa figure, et plonge vers le bord les mains devant. Un peu tard, elle s'y retrouve d'un coup. */
  private rebondir(vue: VueDuDeuxieme): void {
    if (this.plongeon !== null) {
      if (vue.mouvement !== 'vers un bord' && vue.mouvement !== 'rebond') this.plongeon = null
      else if (vue.seRenvoie && vue.seRenvoie.genre !== this.renvoiMontre) {
        // Il garde Espace : elle se tassait pour repartir ailleurs, ce sera vers le ciel. Elle en est au même point.
        const { plongeon } = this
        this.prendre(rebond(0, this.droite, vue.seRenvoie), this.geste?.place ?? this.posee, ENCHAINE)
        this.plongeon = plongeon
        this.renvoiMontre = vue.seRenvoie.genre
      }
      return
    }
    const plonge = vue.mouvement === 'vers un bord' && vue.seRenvoie !== null && vue.reste !== null
    if (!plonge && vue.mouvement !== 'rebond') return
    this.droite = !this.droite
    const tourne = vue.force > 0 && vue.vitesse > 1 ? angleCourt(vue.demande - Math.atan2(vue.vx, vue.vz)) : 0
    this.prendre(rebond(tourne, this.droite, vue.seRenvoie ?? undefined), 0, ENCHAINE)
    this.plongeon = plonge ? Math.max(0.02, vue.reste!) : 0
    this.posee = 0
    this.renvoiMontre = vue.seRenvoie?.genre ?? null
    this.seRetourne = this.renvoiMontre === 'demi-tour'
  }

  /** Où elle en est de son geste. */
  private continuer(geste: Geste, vue: VueDuDeuxieme, dt: number): void {
    const { place: avant, figure } = geste
    const { duree } = this.piste(figure.nom)
    if (this.plongeon !== null) geste.place = this.surLesMains(vue, this.plongeon)
    else if (vue.frappe !== null) geste.place = vue.mouvement === 'arc' ? melanger(BAM, REPART, vue.frappe) : Math.max(avant, FRAPPEE * vue.frappe)
    else if (vue.reste !== null && vue.duree !== null) geste.place = Math.max(avant, enVol(vue.duree - vue.reste, vue.duree))
    else if (figure === FUSEE) geste.place = Math.max(avant, vue.depuisDebut < SE_DRESSE ? (FLECHE * vue.depuisDebut) / SE_DRESSE : melanger(FLECHE, OUVERTE, palier(...S_OUVRE, vue.vy / this.decollage)))
    else geste.place = Math.min(1, avant + dt / duree)
    if (this.part && this.plongeon === null && this.partir(this.part, vue, dt)) return
    // Un rebond sur ses mains et son super saut gardent leurs gestes : leurs poses sont dessinées.
    if (this.volCalcule && this.plongeon === null && figure !== FUSEE && !SUR_SES_MAINS.test(figure.nom)) return this.poserEnVol(vue, dt)
    this.faire(figure.nom, geste.place)
    this.piste(figure.virage).place = geste.place
    this.animations.remplacer(figure.virage, figure.part)
  }

  private get volCalcule(): boolean {
    return (this.reglages?.perso.vol ?? 0) === 0
  }

  /** Elle se met à voler, ou arrête : lancée, son élan l'emporte dans un tour. */
  private changerDeVol(mouvement: string, avant: string, vue: VueDuDeuxieme): void {
    // Dès la première image de son vol, sa chute est déjà cassée : c'est celle d'avant qui compte.
    const { tombait } = this
    this.tombait = vue.vy
    if (!this.volCalcule || mouvement === avant) return
    const vite = Math.hypot(vue.vitesse, vue.vy)
    const { salto, vrille } = this.assiette
    const libre = !salto.tourne && !vrille.tourne && !this.lanceVrille.prepare && vue.retombeDans > EN_LIBERTE
    if (mouvement === 'vol') {
      this.poses.reprendre(FILE.includes(avant) || ['propulsion', 'vers un bord', 'rebond', 'arc', 'super saut', 'esquive libre'].includes(avant), this.volait)
      this.petitsCoups.partir()
      // Elle tombait vite : ses mains la rattrapent en la faisant rouler.
      if (libre && (vue.vy < ROULE_EN_TOMBANT || tombait < TOMBAIT_A)) this.lanceVrille.lancer(this.filee.vire < 0 || this.droite ? -1 : 1, ROULE_EN)
      this.droite = !this.droite
    } else if (avant === 'vol' && !vue.auSol && EN_L_AIR.includes(mouvement)) {
      // Un petit coup de R2 : sa paume n'a pas eu le temps d'exploser, elle ne tourne pas.
      if (this.lanceVrille.prepare) this.lanceVrille.oublier()
      const { volait } = this.poses
      if (volait && vue.vy > SUR_SON_ELAN.monte && vue.retombeDans > SUR_SON_ELAN.libre) {
        this.file = { tourne: null, droite: vue.vy > TOUT_DROIT * vite }
        return
      }
      this.poses.arreter()
    }
  }

  /** Elle file encore sur l'élan de son vol, et profite du sommet. Faux : c'est fini, ou autre chose la prend. */
  private suivreSonElan({ mouvement, auSol, vy, retombeDans, faitUnSalto }: VueDuDeuxieme, dt: number): void {
    const { file, assiette: { salto } } = this
    if (!file) return
    if (auSol || !this.volCalcule || this.enParkour || !['envol', 'chute'].includes(mouvement) || this.geste || retombeDans < SUR_SON_ELAN.sol) this.file = null
    else if (file.tourne !== null) {
      file.tourne += dt
    } else if (vy < SUR_SON_ELAN.sommet) {
      if (faitUnSalto && file.droite && retombeDans > SUR_SON_ELAN.salto + SUR_SON_ELAN.sol) {
        salto.lancer(-1, SUR_SON_ELAN.salto)
        file.tourne = 0
      } else this.file = null
    }
  }

  /** Le joueur règle sa chute : elle garde ses poses de vol, jusqu'à ce que ses paumes la remettent debout. */
  private suivreSaChute({ chute }: VueDuDeuxieme): void {
    this.tombe = chute !== null && !chute.debout && this.volCalcule && !this.enParkour && !this.poses.entreDeuxCoups
  }

  /** Ses poses de vol, dosées par sa route. */
  private poserEnVol(vue: VueDuDeuxieme, dt: number): void {
    const { salto, vrille } = this.assiette
    this.enPoses = true
    // Elle ne court plus, et reprendra de n'importe quel pied.
    this.faire('File', 0.5)
    this.piste('File').but = 0
    this.poses.avancer(this.animations, {
      ...{ vol: vue.mouvement === 'vol', vx: vue.vx, vy: vue.vy, vz: vue.vz, vire: this.filee.vire, fond: this.filee.fond, reste: vue.mouvement === 'vers un bord' ? vue.reste : null, seFreine: vue.seFreine },
      ...{ salto: salto.enBoule, vrille: vrille.enBoule, bras: this.lanceVrille, chute: this.tombe ? vue.chute : null, tenu: vue.frappe !== null, recule: this.dosAuVol !== null },
    }, dt)
  }

  /** Elle joue son départ. Faux quand il est fini : son vol calculé prend la suite. */
  private partir(part: NonNullable<GestesDuDeuxieme['part']>, vue: VueDuDeuxieme, dt: number): boolean {
    const { duree } = this.piste(part.nom)
    // Tant que l'explosion la tient, elle se ramasse. Ce n'est qu'en partant qu'elle s'ouvre.
    if (vue.frappe !== null) part.age = Math.max(part.age, PRETE * duree * vue.frappe)
    else part.age = Math.max(part.age, PRETE * duree) + dt * S_OUVRE_EN
    // Déjà au bord : elle tend ses paumes pour se freiner, sans finir son départ.
    if (vue.seFreine > 0) {
      this.part = null
      this.animations.couper(CLAQUE)
      return false
    }
    if (part.age < duree) {
      this.faire(part.nom, part.age / duree)
      return true
    }
    this.part = null
    this.animations.couper(ENCHAINE)
    this.emporter(vue, part.salto, part.vrille)
    return false
  }

  /** Elle plonge, puis ses mains tiennent le bord et son corps passe par-dessus. */
  private surLesMains(vue: VueDuDeuxieme, debut: number): number {
    const { prise } = this
    const surLeBord = vue.mouvement === 'rebond'
    const reste = surLeBord ? 0 : (vue.reste ?? 0)
    if (!surLeBord) this.posee = (MAINS_POSEES * (debut - reste)) / Math.max(debut, S_Y_POSE)
    const genre = vue.seRenvoie?.genre ?? 'mains'
    const place = surLeBord ? melanger(this.posee, BAM, Math.min(1, vue.depuisDebut / RENVOIS[genre].temps)) : this.posee
    if (!surLeBord || vue.depuisDebut < ATTRAPE) {
      const allure = Math.hypot(vue.vx, vue.vz)
      const [dx, dz] = allure > 1 ? [vue.vx / allure, vue.vz / allure] : [Math.sin(vue.cap), Math.cos(vue.cap)]
      const loin = DEVANT_ELLE + reste * allure
      const bord = vue.vise ?? vue.bordTouche
      Object.assign(prise, { x: vue.x + dx * loin, y: bord?.piedsY ?? vue.y, z: vue.z + dz * loin, dx, dz })
      // Ses pieds, ou sa main, se posent pour de bon sur le bord.
      if (bord && genre !== 'mains') prise.y = bord.y
      if (bord && bord.genre !== 'bord') Object.assign(prise, { x: bord.x, y: bord.y, z: bord.z })
    }
    this.hisse = (prise.y - vue.y) * palier(0, MAINS_POSEES, place)
    this.tientLeBord = ['mains', 'main', 'demi-tour'].includes(genre) && (surLeBord || reste < ATTRAPE)
    if (genre === 'mains' && (surLeBord || reste < ATTRAPE)) {
      this.mains.tenir('G', prise.x + prise.dz * DE_COTE, prise.y, prise.z - prise.dx * DE_COTE)
      this.mains.tenir('D', prise.x - prise.dz * DE_COTE, prise.y, prise.z + prise.dx * DE_COTE)
    }
    return place
  }

  protected override courir(vue: VueDuDeuxieme, reglages: Reglages, dt: number): void {
    this.aPied = true
    this.suivreLeFreinage(vue, reglages, dt)
    // Elle se met à courir : sa foulée commence là où sont déjà ses jambes, et pas toujours au même pas.
    const court = vue.mouvement === 'course' && vue.force > 0
    if (court && !this.couraitDeja && !this.phaseDite) this.phase = this.foulee.reprendre('Course')
    this.couraitDeja = court
    this.phaseDite = false
    super.courir(vue, reglages, dt)
    const { freinage } = this
    if (!freinage) return
    const piste = this.piste(FREINAGE)
    piste.place = Math.min(0.999, freinage.depuis / piste.duree)
    this.animations.remplacer(FREINAGE, freinage.poids * palier(0, FINIT_DE_FREINER, this.finDuFreinage(freinage.poids) - freinage.depuis))
    this.temoins.dire('Freinage', freinage.poids, `${Math.round(freinage.poids * 100)} %`)
  }

  /** Elle part : sa vitesse monte si vite que la marche n'a pas le temps d'exister. Elle se jette tout de suite dans sa course. */
  protected override allureVisee({ vitesse, force }: VueDuDeuxieme, dt: number): number {
    if (dt > 0) this.elanVu = lisser(this.elanVu, Math.max(0, vitesse - this.vitesseAvant) / dt, 30, dt)
    this.vitesseAvant = vitesse
    return force > 0 ? Math.min(vitesse + this.elanVu * SE_LANCE, Math.max(vitesse, this.infos.Course!.seule ?? 0)) : 0
  }

  /** Le même pied touche le sol au même moment, qu'elle marche ou qu'elle coure. */
  protected override decalage(nom: string): number {
    return this.decalages[nom] ??= this.foulee.decaler(nom, 'Course')
  }

  protected override plancher(nom: string): number {
    return nom === 'Marche' ? 0 : AU_RALENTI
  }

  protected override rythme(cadence: number, { vitesse }: VueDuDeuxieme, dt: number): number {
    return this.foulee.rythmer(['Marche', 'Course', 'Sprint'].map((nom) => [nom, this.piste(nom).but, this.decalage(nom)] as const), this.phase, cadence, vitesse, 1, dt)
  }

  /** Son freinage, tant qu'il se joue : depuis quand, et à quel point il se voit. */
  get freinageEnCours(): { depuis: number; poids: number } | null {
    return this.freinage
  }

  /** Quand il s'efface, en secondes : entier, il va jusqu'au bout de son geste ; léger, il se relève tôt. */
  private finDuFreinage(poids: number): number {
    return this.piste(FREINAGE).duree * melanger(FREINAGE_COURT, 1, poids)
  }

  /** Il commence quand on lâche la direction en courant, et s'arrête si on repart. */
  private suivreLeFreinage({ mouvement, auSol, force, vitesse }: VueDuDeuxieme, { course }: Reglages, dt: number): void {
    if (!this.aSonFreinage || mouvement !== 'course' || !auSol || force > 0) {
      this.freinage = null
      this.elanAvant = mouvement === 'course' && auSol ? vitesse : 0
      return
    }
    const sans = SANS_FREINAGE * course.croisiere
    if (this.elanAvant > sans) {
      this.freinage = { depuis: 0, poids: palier(sans, allures(course)(1), this.elanAvant) }
      this.animations.couper(PLANTE)
    }
    else if (this.freinage) {
      this.freinage.depuis += dt
      if (this.freinage.depuis >= this.finDuFreinage(this.freinage.poids)) this.freinage = null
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
    if (this.enPoses) return DEJA_DOUX
    if (this.sautMontre !== null) return CLAQUE
    if (this.aPied) return Math.max(this.tranquille ? RETOUR : PAS_A_PAS, super.fondu(vue, reglages))
    if (EN_CHARGE.includes(vue.mouvement)) return GLISSE
    return this.lancee ? PLANE : super.fondu(vue, reglages)
  }

  /** Debout sur le sol, ses semelles le touchent ; à la course, elles ont le droit de le quitter. */
  protected override poserLesPieds(vue: VueDuDeuxieme): void {
    this.poserSesAppuis(vue)
    const suit = vue.auSol && ['roulade', 'course'].includes(vue.mouvement) && this.geste === null && this.combat === null && vue.choc === null && this.sautMontre === null
    this.roulade.avancer(suit, vue.cap, (this.reglages?.glisse.dureeRoulade ?? DUREE_ORDINAIRE) / DUREE_ORDINAIRE, this.pasDeTemps)
  }

  private poserSesAppuis(vue: VueDuDeuxieme): void {
    this.corps.position.y = 0
    // Elle quitte le sol ou y revient : ses appuis ne la prennent pas d'un coup.
    const vole = this.piste('Course').part.valeur + this.piste('Sprint').part.valeur
    const pose = this.aPied && vue.auSol
    this.appui = pose ? lisser(this.appui, 1 - borner(vole, 0, 1), SE_TIENT, this.pasDeTemps) : lisser(this.appui, 0, LAISSE, this.pasDeTemps)
    this.corps.updateMatrixWorld(true)
    // Ses pas s'allongent autant que sa course se voit. Qu'elle saute ou freine, ils reviennent à ceux de son geste sans à-coup.
    this.foulee.allonger(pose ? borner(vole + this.piste('Marche').part.valeur, 0, 1) : 0, this.pasDeTemps)
    if (!vue.auSol) this.appuis.oublier()
    // Une chute se lit dans ses genoux, même pendant qu'une réception se joue.
    const plie = vue.auSol ? this.vivant.plie * this.vif : 0
    if (!vue.auSol || (!pose && this.appui < 0.01 && plie < 0.002)) return
    if (plie > 0) {
      this.corps.position.y -= plie
      this.corps.updateMatrixWorld(true)
    }
    if (pose) this.buste.rebondir(this.pasDeTemps)
    this.appuis.poser(this.corps, this.appui, pose ? { hauteur: vue.solSous, dose: (this.reglages?.perso.terrain ?? 100) / 100, dt: this.pasDeTemps } : undefined)
    if (pose) this.temoins.dire('Pieds sur le terrain', this.appuis.relief / 0.2, `${(this.appuis.relief * 100).toFixed(0)} cm`)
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
    this.liant.avancer(dt)
    this.seTenirDroite(dt)
    this.arme = lisser(this.arme, vue.auSol && this.sautMontre === null && !EN_CHARGE.includes(vue.mouvement) ? (this.sauts ? palier(0.15, 0.3, vue.arme) : palier(0.12, 0.45, vue.arme)) : 0, 16, dt)
    if (this.sauts) this.seCharger()
    else if (this.arme > 0.01) this.armer.poser(1, this.arme * 0.92)
    const saute = this.sauts?.enLAir === true && this.sautMontre !== null
    const ordinaire = this.reglages ? chocDUnSaut(this.reglages.saut) : 5
    // Calculée, sa jambe de devant est celle que son départ a lancée : ses pieds, encore à sa course, ne le disent pas.
    const devant = (this.sauts?.calcule && !this.sauts.dessine ? this.sauts.devant : null) ?? this.gaucheDevant(vue)
    this.calcule.avancer(saute ? this.sauts!.calcul : 0, vue.airCalcule ? vue.coupDePied : 0, vue.vy, ordinaire, devant, vue.auSol, dt)
    this.enLAir.avancer(saute, vue.vy, vue.vitesse, vue.avantLeSol, this.calcule.poids > 0.02 ? this.calcule.gaucheDevant : devant, vue.auSol, dt, this.sautMontre?.startsWith('Saut guide') && this.reglages ? parts(PRISE_DU_GUIDE, ordinaire) : undefined, this.sauts?.calcule === true && (!this.sauts.dessine || this.calcule.poids > 0.5))
    this.petitsCoups.avancer(this.poses.redresse, this.enPoses ? (this.poses.petit * (this.reglages?.perso.coups ?? 100)) / 100 : 0, dt)
    this.plongee.avancer(this.enPoses ? this.poses.plonge : 0, this.enPoses ? this.poses.plane : 0, -vue.vy, (this.reglages?.perso.plongee ?? 100) / 100, dt)
    this.epaules.avancer(saute, saute && this.sautMontre!.startsWith('Saut'), vue.vy, dt)
    this.temoins.dire('Bras ouverts en chute', this.enLAir.ouvre / OUVERTS, `${this.enLAir.ouvre.toFixed(0)}°`)
    this.jeter(vue, dt)
    this.vivantes.avancer(vue, dt, { G: this.osDesMains.G.getWorldPosition(MAIN).y - vue.y, D: this.osDesMains.D.getWorldPosition(MAIN).y - vue.y })
    const vit = this.geste !== null || vue.bond !== null || this.lancee || EN_CHARGE.includes(vue.mouvement) || vue.mouvement === 'vol'
    for (const ou of PARTOUT) {
      const but = vit ? 1 : saute ? TRAINE : this.combat !== null ? this.auCombat(ou, vue) : this.aPied && !ou.startsWith('jambe') ? (ou === 'tronc' ? TETE_SUIT : BRAS_SUIVENT) * Math.min(1, this.vif) : 0
      this.vie[ou] = lisser(this.vie[ou], but, but > 0 || this.combat !== null ? 40 : 9, dt)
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
    this.epaules.tordre(dt)
    if (saute) this.calcule.paumes()
    const { salto, vrille } = this.assiette
    if (!this.enPoses) this.lanceVrille.oublier()
    else if (this.lanceVrille.avancer(vrille, dt)) this.lanceuse = this.lanceVrille.main
    if (!this.lancee || this.enParkour) for (const tour of [salto, vrille]) tour.finir(!vue.auSol && !this.enParkour && vue.retombeDans > FINIT_EN_L_AIR + VA_TOUCHER ? FINIT_EN_L_AIR : FINIT_VITE)
    const libre = this.lancee && !EN_CHARGE.includes(vue.mouvement)
    this.assiette.avancer(libre ? dvx * Math.cos(vue.cap) - dvz * Math.sin(vue.cap) : 0, this.surSaPente(vue), dt)
    allure.set(vx, vy, vz)
    // Elle n'est plus posée : ses gestes reprennent la main, sans retard.
    if (!this.tranquille) {
      this.reprise.oublier(this.combat === null ? undefined : SE_BAT)
      this.occupee = false
    }
    this.etaitPosee = this.tranquille
    this.reprise.avancer(dt)
    const aElle = !(vue.choc !== null || this.enParkour || this.eclipsee || this.aLaVoiture || this.tirait || this.geste !== null || this.lancee || ['roulade', 'glissade', 'vol', 'charge', 'charge murale'].includes(vue.mouvement))
    const [reste, buste] = !aElle ? [0, 1] : this.combat === null ? [1, 1] : this.resteAuCombat(vue)
    if (this.reglages) this.vivant.avancer(vue, reste, this.reglages, this.roulis, dt, buste)
    if (aElle && this.combat !== null) this.temoins.dire('Corps vivant au combat', reste, `${Math.round(reste * 100)} %${buste ? '' : ', tête'}`)
    for (const [nom, tour] of [['Salto', salto], ['Vrille', vrille]] as const) this.temoins.dire(nom, tour.tourne ? 1 : 0, `${Math.abs(THREE.MathUtils.radToDeg(tour.angle)).toFixed(0)}°`)
    // Dans sa course seulement : un saut, un freinage ou une charge ont besoin de ses bras.
    if (this.reglages) this.vivant.froler(vue, this.mains, this.aPied && !this.freinage && this.arme < 0.05 && !vue.enGarde ? (this.reglages?.perso.frole ?? 100) / 100 : 0, this.reglages, dt)
    this.poignets.avancer({ G: this.appuiDeLaMain('G', vue), D: this.appuiDeLaMain('D', vue) }, dt)
  }

  /** De 0 à 1 : de combien cette main s'appuie sur le sol, un bord ou une voiture. Son poignet plie alors autant qu'il faut pour qu'elle reste à plat. */
  private appuiDeLaMain(main: 'G' | 'D', vue: VueDuDeuxieme): number {
    if (this.enParkour || this.aLaVoiture || (this.plongeon !== null && this.tientLeBord)) return 1
    return vue.auSol ? auSolDe(this.osDesMains[main].getWorldPosition(MAIN).y - vue.y) : 0
  }

  /** Ce qui reste de son corps vivant pendant qu'elle se bat, et si son buste en est : il porte ses bras, rien ne le bouge quand ils frappent. */
  private resteAuCombat({ coup, bond, renvoi, vrille }: VueDuDeuxieme): readonly [number, number] {
    const membre = coup?.geste.membre
    if (membre === 'tete') return [0, 0]
    return [PENDANT_UN_COUP, membre === 'main' || membre === 'coude' || bond || renvoi || vrille ? 0 : 1]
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
    if (this.enPoses) return this.poses.couche
    if (this.part) return borner(this.part.pente - (frappe !== null ? this.pente : Math.atan2(vy, vitesse)), -0.6, 0.6)
    if (mouvement === 'vol') return EN_AVANT - Math.atan2(vy, vitesse) * (vy > 0 ? EN_MONTANT : EN_PLONGEANT)
    if (!this.lancee || this.plongeon !== null || mouvement === 'rebond' || FILE.includes(mouvement) || this.geste?.figure === FUSEE) return 0
    const pente = frappe !== null ? this.pente : Math.atan2(vy, vitesse)
    if (mouvement === 'vers un bord') return -pente * SUIT_SA_PENTE * (1 - palier(...SE_REDRESSE, this.geste?.place ?? 1))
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

/** Où en est sa figure à ce moment d'un vol : elle part et finit toujours à la même vitesse, quel que soit le temps qu'il dure. */
function enVol(depuis: number, duree: number): number {
  const [part, arrive] = [Math.min(SE_JETTE, duree * 0.25), Math.min(SE_POSE, duree * 0.48)]
  if (depuis < part) return melanger(FRAPPEE, JETEE, depuis / part)
  const reste = duree - depuis
  if (reste < arrive) return melanger(1, FILEE, borner(reste / arrive, 0, 1))
  return melanger(JETEE, FILEE, (depuis - part) / Math.max(0.01, duree - part - arrive))
}

const TOUR = new THREE.Quaternion()
const [DEVANT, HAUT] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)]
