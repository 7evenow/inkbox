import * as THREE from 'three'
import { angleCourt, borner, lisser, melanger, palier, Ressort } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Impact, Solide, Terrain } from '../simulation/terrain'
import type { Consignes } from './consignes'
import type { Vue } from './vue'

/** Hauteur du regard au repos, en radians : un peu au-dessus de lui. */
const TANGAGE_REPOS = 0.2
const TANGAGE_MIN = -0.6
const TANGAGE_MAX = 1.35
/** La caméra ne tourne seule qu'après ce délai sans toucher au regard, puis monte doucement en force. */
const DELAI_RETOUR = 0.9
const RAMPE_RETOUR = 1.1
/** Distance gardée devant un mur. */
const MARGE_MUR = 0.28
/** Regard levé, elle est tout près du sol. Quand il y retombe d'un coup, elle garde au moins cette distance. */
const MARGE_SOL = 0.1
/** Pour garder tout l'écran dégagé, elle regarde en arrière par cinq rayons : écarts sur le côté, et en hauteur. */
const LARGEUR = 0.2
const ECARTS = [
  [0, 0],
  [LARGEUR, 0.12],
  [-LARGEUR, 0.12],
  [LARGEUR, -0.12],
  [-LARGEUR, -0.12],
] as const
/** Le long d'un mur, elle s'en tient à cette distance, et se décale au plus de cet angle autour de lui. */
const ECART_DU_MUR = 0.5
const DETOUR = 0.6
/** Elle se décale à cette vivacité, et seulement si elle y gagne autant de place, en mètres : dans un coin, elle hésiterait entre les deux murs. */
const [SE_DECALE, GAGNE] = [16, 0.5]
/** Vraiment coincée contre lui, elle passe par-dessus son épaule : de combien elle monte, en mètres et en radians. */
const [EPAULE, PLONGEE] = [1.6, 0.45]
const [A_L_AISE, COINCEE] = [2.6, 1.1]
/** Vitesse à laquelle le point visé sort d'un mur. */
const RETENUE = 18
/** Au plus près, quand un mur est juste derrière lui. */
const DISTANCE_MIN = 0.7
/** Un rayon de côté arrêté d'aussi près, en mètres, ne fait que raser un rebord collé à lui : un vrai mur arrêterait aussi celui du milieu. */
const RASE = 0.35
/** En pleine chute, elle mesure aussi la place là où il sera dans ce temps-là, en secondes : un rebord qu'il dépasse ne surgit pas devant elle. */
const ANTICIPE = 0.12

/** Elle s'approche vite d'un mur qui arrive, et recule doucement. Mais elle attend un peu avant de reculer : devant une suite d'obstacles, elle ferait des allers-retours. Et elle prend son élan à cette vivacité. */
const [APPROCHE, ELOIGNE, PATIENTE, PREND_SON_ELAN] = [26, 7, 0.22, 12]

/** La place que lui laissent les murs, en douceur. */
export class Recul {
  valeur = Infinity
  private depuis = Infinity
  private elan = 0

  suivre(libre: number, voulu: number, dt: number): number {
    this.valeur = Math.min(this.valeur, voulu)
    this.depuis = libre < this.valeur - 0.02 ? 0 : this.depuis + dt
    const recule = libre > this.valeur && this.depuis > PATIENTE
    this.elan = recule ? lisser(this.elan, ELOIGNE, PREND_SON_ELAN, dt) : 0
    if (libre < this.valeur) this.valeur = lisser(this.valeur, libre, APPROCHE, dt)
    else if (recule) this.valeur = lisser(this.valeur, libre, this.elan, dt)
    return this.valeur
  }

  oublier(): void {
    this.valeur = this.depuis = Infinity
    this.elan = 0
  }
}

/** Comment montrer le perso. Les commandes n'en tiennent pas compte : seule l'image change. */
export interface Cadrage {
  /** Angle ajouté autour de lui, en radians : π le montre de face. */
  tour: number
  /** Angle ajouté en hauteur : négatif, on le regarde d'en bas. */
  hausse: number
  /** 1 : distance normale. 0,5 : deux fois plus près. */
  zoom: number
  /** Où il se place dans l'écran, à droite et au-dessus du centre, en parts d'écran. */
  x: number
  y: number
}
export const CADRAGE_DE_JEU: Readonly<Cadrage> = { tour: 0, hausse: 0, zoom: 1, x: 0, y: 0 }
const COTES_DU_CADRAGE = ['tour', 'hausse', 'zoom', 'x', 'y'] as const
/** Face à un boss, elle recule de cette part, monte d'autant de mètres et plonge d'autant de radians : on le voit par-dessus le perso, et le sol avec ses bandes. */
const [AU_LARGE, PLUS_HAUT, PLUS_PLONGEE] = [0.32, 0.75, 0.08]
/** Vitesse à laquelle un nouveau cadrage se met en place. */
const REACTION_CADRAGE = 7

/** Pendu à une barre depuis ce temps-là, il se balance sur place : elle regarde la barre, et ne se balance plus avec lui. */
const [SUR_PLACE, FIXE] = [0.4, 1.3]
/** Hauteur moyenne de ses pieds, sous la barre. */
const SOUS_LA_BARRE = 1.6

/** Elle peut peiner à le suivre, mais il ne la distance jamais de bien plus : entre ces deux écarts, en mètres, elle retrouve tout son suivi. */
const DISTANCEE = [2.6, 4.6] as const

/** À fond, un perso peut ouvrir le champ de cet angle, en degrés. */
const OUVRE = 10
/** Il court droit vers le haut d'une façade : elle passe sous lui et un peu de côté, de ces angles. */
const [PASSE_DESSOUS, DE_COTE] = [0.72, 0.5]
/** Pour ce qui monte bien plus haut que lui, elle lève les yeux d'autant, en mètres. */
const LEVE_LES_YEUX = 0.65

/** Pour voir un choc de près, elle se rapproche de cette part, resserre le champ de cet angle, et se tourne vers lui de cette part. */
const [SE_COLLE, RESSERRE, VERS_LE_CHOC] = [0.3, 7, 0.35]

/** Elle s'écarte aussi de leur ligne, à au moins cet angle, en radians : sinon il cacherait l'autre. */
const DE_BIAIS = 0.8

/** Un coup fait trembler l'image : de combien, en mètres, et à quelle vitesse ça se calme. */
const [TREMBLE, SE_CALME] = [0.075, 9]

/** Le retour derrière lui prend et perd sa vitesse à cette vivacité : il ne part ni ne s'arrête d'un coup. */
const PREND_LE_TOUR = 6
/** Vers ce qu'il faut voir venir, le regard tourne à cette vivacité. Tout près de lui, sa direction change trop vite : entre ces deux distances, en mètres, elle cesse de le suivre. */
const [SE_TOURNE, TROP_PRES] = [7, [1.5, 4] as const]

/**
 * La souplesse du réglage change l'allure de ses changements : reculer, élargir le champ, tourner d'elle-même, s'écarter.
 * ×1 à 100 %, trois fois plus vive à 0, trois fois plus posée à 200 %. Son suivi du perso a ses propres réglages : plus mou,
 * elle passerait derrière le bord d'un toit. Les murs non plus n'en tiennent pas compte.
 */
const allureDe = (souplesse: number): number => 3 ** (1 - souplesse / 100)
/** Rejoint un but aussi vite que `lisser` à cette vivacité, mais sans partir d'un coup. */
const adoucir = (ressort: Ressort, but: number, vivacite: number, dt: number): number => ressort.avancer(but, 2 * vivacite, dt)

/** Le grisement de la vitesse : rien sous la première, tout à la seconde, en m/s. Une chute ne compte qu'au-delà de la troisième. */
const [VITE, A_FOND, CHUTE_SENTIE] = [6.5, 16, 8]
/** Grisée, elle recule de tant, en mètres, et ouvre un peu le champ, en degrés. L'élan et la vitesse réunis ne l'ouvrent jamais de plus que le dernier : au-delà, l'image plie le monde. */
const [PLUS_LOIN, PLUS_LARGE, CHAMP_MAX] = [1.1, 3, 7]
/**
 * Quand il accélère d'un coup, elle le laisse filer : sa vitesse moins celle à laquelle elle s'est habituée, à la première vivacité,
 * donne tant de mètres d'avance par m/s. Jamais plus que la troisième valeur, ni, quand il freine, plus près que la quatrième.
 */
const [S_HABITUE, PAR_M_S, AVANCE_MAX, FREINE_MAX] = [1.2, 0.28, 2.8, 1.2]
/** En l'air, elle le laisse filer moitié moins : en tombant, un mur surgirait derrière elle. */
const EN_L_AIR = 0.5
/** Sur un écran plus large que celui-là, elle ne montre pas plus large sur les côtés : les bords plieraient le monde. */
const ECRAN_LARGE = 16 / 9
/** Ses pieds ne descendent pas plus bas, du milieu de l'image à son bord. */
const PIEDS_AU_PLUS_BAS = 0.84
/** Et le champ claque de tant de degrés par m/s gagné, jusque-là. */
const [CLAQUE_PAR_M_S, CLAQUE_MAX] = [0.3, 2]
/**
 * Quand il part de côté, elle traîne : il file vers ce bord de l'image, à cette part de la largeur du milieu au plus,
 * entre ces deux vitesses en travers de la vue, en m/s. C'est un vrai panoramique, elle tourne : un décentrage tordrait le décor.
 */
const [DECALE, DE_TRAVERS] = [0.25, [1.5, 10] as const]
/** Vivacités de l'avance et du panoramique. */
const [VIENT_L_AVANCE, VIENT_LE_DECALAGE] = [5, 3]

/** Un poteau mince ou un mur invisible ne gênent pas la caméra. */
const gene = ({ element: { fin, role, masque } }: Solide): boolean => !fin && (role !== 'invisible' || masque === true) && role !== 'limite'

/** Suit le perso sans à-coup : des ressorts sans rebond, et jamais dans un mur. */
export class Camera {
  readonly oeil = new THREE.PerspectiveCamera(62, 1, 0.12, 700)
  /** Le cadrage voulu : la caméra s'y rend en douceur. */
  cadrage: Readonly<Cadrage> = CADRAGE_DE_JEU
  /** Direction du regard autour de lui, en radians. 0 regarde vers +z. */
  lacet = 0
  tangage = TANGAGE_REPOS
  private readonly x = new Ressort()
  private readonly y = new Ressort()
  private readonly z = new Ressort()
  private vitesseX = 0
  private vitesseZ = 0
  /** La barre où il se balance, et à quel point elle la regarde. */
  private readonly barre = new THREE.Vector3()
  private fixe = 0
  /** Recul voulu, qui suit la vitesse, et recul permis par les murs : séparés pour ne pas trembler. */
  private readonly recul = new Ressort()
  /** Ce recul, plus l'avance qu'elle lui laisse : jusqu'où les murs sont mesurés. */
  private loin = 0
  /** La vitesse à laquelle elle s'est habituée, l'avance qu'il prend sur elle, et son décalage dans l'image, dû au panoramique. */
  private habituee = 0
  private readonly avance = new Ressort()
  private readonly decalage = new Ressort()
  private readonly permis = new Recul()
  /** Le recul que les murs permettraient si elle ne passait pas par-dessus son épaule : c'est lui qui dit si elle est coincée. */
  private readonly place = new Recul()
  /** Au-delà de ce recul, elle passerait sous le sol. */
  private avantLeSol = Infinity
  /** De combien elle se décale autour de lui pour longer un mur. */
  private readonly detour = new Ressort()
  /** Hauteur du point visé au-dessus de ses pieds : elle baisse quand il glisse. */
  private hauteur = 1.4
  private readonly champ = new Ressort(62)
  private coup = 0
  /** De 0 à 1 : à quel point elle le suit vers le haut d'une façade. */
  private readonly versLeHaut = new Ressort()
  /** Le côté d'où elle regarde le mur : 1 ou -1. Elle garde celui où elle était. */
  private cote = 1
  private depuisRegard = Infinity
  /** La vitesse à laquelle elle repasse seule derrière lui, et celle qui tourne le regard vers ce qu'il faut voir venir. */
  private tourneSeul = 0
  private readonly guet = new Ressort()
  /** De combien elle a tourné autour de lui, à la demande du perso. */
  private readonly profil = new Ressort()
  /** De 0 à 1 : à quel point elle fait de la place à ce qui monte bien plus haut que lui. */
  private readonly grand = new Ressort()
  /** De 0 à 1 : à quel point elle est venue voir un choc, et où il a eu lieu. */
  private pres = 0
  private readonly choc = new THREE.Vector3()
  /** De combien elle tourne autour de lui pour le voir. */
  private biais = 0
  /** De 0 à 1 : ce qui la fait encore trembler. */
  private secousse = 0
  /** Face à un boss. Elle s'y met en douceur, de 0 à 1. */
  auLarge = false
  private readonly large = new Ressort()
  private temps = 0
  /** Le cadrage du moment, en route vers celui qu'on veut. */
  private readonly cadre = { tour: new Ressort(), hausse: new Ressort(), zoom: new Ressort(1), x: new Ressort(), y: new Ressort() }
  private readonly cible = new THREE.Vector3()
  /** Ce qui sépare le point visé de là où les ressorts l'auraient mis, dans un mur. */
  private readonly retenue = new THREE.Vector3()

  constructor(private readonly terrain: Terrain) {}

  /** Tourne le regard, en radians. */
  regarder(lacet: number, tangage: number): void {
    if (lacet === 0 && tangage === 0) return
    this.lacet += lacet
    this.tangage = borner(this.tangage + tangage, TANGAGE_MIN, TANGAGE_MAX)
    this.depuisRegard = this.tourneSeul = 0
  }

  /**
   * Tourne le regard vers ce qu'il faut voir venir, sans à-coup. `ou` : la chose, ou null quand il n'y a plus rien à guetter.
   * Ce que le joueur fait de son regard s'y ajoute.
   */
  suivreDesYeux(ou: Readonly<{ x: number; z: number }> | null, lui: Readonly<{ x: number; z: number }>, { camera }: Reglages, dt: number): void {
    if (!ou) return this.guet.poser(0)
    const [ex, ez] = [ou.x - lui.x, ou.z - lui.z]
    const ecart = angleCourt(Math.atan2(ex, ez) - this.lacet) * palier(...TROP_PRES, Math.hypot(ex, ez))
    this.guet.valeur = -ecart
    this.regarder(adoucir(this.guet, 0, SE_TOURNE * allureDe(camera.souplesse), dt) + ecart, 0)
  }

  /** De combien le joueur lève les yeux, en radians : 0 au repos, négatif quand il regarde ses pieds. */
  get hausse(): number {
    return TANGAGE_REPOS - this.tangage
  }

  /** Un choc : `force`, de 0 à 1. */
  secouer(force: number): void {
    this.secousse = Math.max(this.secousse, force)
  }

  /** Elle vient voir ce choc de plus près : `part`, de 0 à 1. */
  approcher({ x, y, z }: { x: number; y: number; z: number }, part: number): void {
    if (this.choc.x !== x || this.choc.z !== z) {
      this.choc.set(x, y, z)
      this.biais = this.sEcarter(x - this.x.valeur, z - this.z.valeur, DE_BIAIS)
    }
    this.pres = part
  }

  /** Force des secousses, en %. */
  tremblement = 100

  /** Un autre perso est en jeu : ce que le précédent lui demandait ne compte plus. */
  oublier(): void {
    this.pres = this.secousse = 0
    this.tremblement = 100
  }

  /** Se place d'un coup derrière lui, après un retour au départ. */
  poser(vue: Vue, reglages: Reglages): void {
    this.lacet = vue.cap
    this.tangage = TANGAGE_REPOS
    this.x.poser(vue.x)
    this.hauteur = reglages.camera.hauteur
    this.y.poser(vue.y + this.hauteur)
    this.z.poser(vue.z)
    this.vitesseX = this.vitesseZ = this.fixe = this.coup = this.secousse = this.tourneSeul = 0
    this.profil.poser(0)
    this.habituee = 0
    this.avance.poser(0)
    this.decalage.poser(0)
    this.grand.poser(0)
    this.versLeHaut.poser(0)
    this.guet.poser(0)
    // Leur valeur reste, leur élan non : rien ne continue de bouger après la coupe.
    for (const ressort of [this.champ, this.large]) ressort.vitesse = 0
    this.retenue.set(0, 0, 0)
    for (const nom of COTES_DU_CADRAGE) this.cadre[nom].poser(this.cadrage[nom])
    this.recul.poser((this.loin = this.reculVoulu(reglages, 0)))
    this.permis.oublier()
    this.place.oublier()
    this.detour.poser(0)
    this.depuisRegard = Infinity
  }

  /** Passe derrière lui. Les commandes répondent tout de suite ; l'image, elle, tourne en douceur. */
  passerDerriere(cap: number): void {
    this.cadre.tour.valeur = angleCourt(this.cadre.tour.valeur + this.lacet - cap)
    this.cadre.hausse.valeur += this.tangage - TANGAGE_REPOS
    this.tourneSeul = 0
    this.lacet = cap
    this.tangage = TANGAGE_REPOS
  }

  /** Se rend au cadrage voulu, même quand le jeu est au ralenti. */
  cadrer(dt: number): void {
    for (const nom of COTES_DU_CADRAGE) adoucir(this.cadre[nom], this.cadrage[nom], REACTION_CADRAGE, dt)
  }

  /** `consignes` : ce que le perso en cours lui demande en plus. */
  avancer(lui: Vue, reglages: Reglages, consignes: Consignes, dt: number): void {
    const regles = reglages.camera
    const allure = allureDe(regles.souplesse)
    const large = adoucir(this.large, this.auLarge ? 1 : 0, 2 * allure, dt)
    this.revenirDerriere(lui, reglages, consignes.tientLeRegard, dt)
    consignes.donner(lui, this, dt)
    const vue = consignes.suivre(lui, dt)

    // Le point visé suit le perso, avec sa vitesse : à vitesse régulière, aucun retard.
    const surBarre = vue.mouvement === 'barre'
    if (surBarre) this.barre.set(vue.appui.x, vue.appui.y - SOUS_LA_BARRE, vue.appui.z)
    this.fixe = lisser(this.fixe, surBarre ? palier(SUR_PLACE, FIXE, vue.depuisDebut) : 0, 8, dt)
    this.vitesseX = lisser(this.vitesseX, vue.vx * (1 - this.fixe), consignes.suit, dt)
    this.vitesseZ = lisser(this.vitesseZ, vue.vz * (1 - this.fixe), consignes.suit, dt)
    const tendue = palier(...DISTANCEE, Math.hypot(vue.x - this.x.valeur, vue.z - this.z.valeur))
    const [suivi, accompagne] = [regles.suivi * melanger(consignes.colle, 1, tendue), melanger(consignes.accompagne, 1, tendue)]
    this.x.avancer(melanger(vue.x, this.barre.x, this.fixe), suivi, dt, this.vitesseX * accompagne)
    this.z.avancer(melanger(vue.z, this.barre.z, this.fixe), suivi, dt, this.vitesseZ * accompagne)
    // Dans les grandes chutes, ou quand un pouvoir l'emporte, elle anticipe pour ne pas se laisser distancer.
    const chute = vue.auSol ? 0 : (consignes.emporte ?? palier(9, 16, -vue.vy))
    const grand = adoucir(this.grand, consignes.grand ? 1 : 0, 4 * allure, dt)
    this.hauteur = lisser(this.hauteur, melanger(regles.hauteur, regles.hauteurBasse, vue.bas), 9, dt)
    this.y.avancer(melanger(vue.y, this.barre.y, this.fixe) + this.hauteur + PLUS_HAUT * large, regles.suiviHauteur * (1 + 0.45 * chute) * Math.max(1, consignes.colle), dt, vue.vy * chute)
    this.retenirLaCible(vue, this.hauteur, dt)
    this.cible.y += LEVE_LES_YEUX * grand
    // Ce qui est si grand a besoin de toute la place : elle ne s'en approche pas.
    const pres = this.pres * (1 - borner(grand, 0, 1))
    this.cible.lerp(this.choc, VERS_LE_CHOC * pres)

    const { facade } = consignes
    const vitesse = Math.hypot(this.vitesseX, this.vitesseZ, consignes.monte ? vue.vy : 0)
    const versLeHaut = adoucir(this.versLeHaut, facade ? borner(vue.vy / 20, -0.5, 1) : 0, (facade ? 6 : 3.5) * allure, dt)
    this.profil.avancer(consignes.deCote, consignes.vaDeCote * allure, dt)
    // La sensation de vitesse, dosée par le réglage « Dynamisme ».
    const dose = regles.dynamisme / 100
    // Au-delà de 100 %, elle ne s'éloigne pas plus : un toit la couperait d'un coup en tombant. Le champ et le décalage, eux, continuent.
    const doseDuRecul = Math.min(1, dose)
    const allant = Math.hypot(this.vitesseX, this.vitesseZ, Math.max(0, -vue.vy - CHUTE_SENTIE))
    const grise = palier(VITE, A_FOND, allant) * consignes.vitesseSentie
    this.habituee = lisser(this.habituee, allant, S_HABITUE, dt)
    const gagne = allant - this.habituee
    const avance = adoucir(this.avance, borner(gagne * PAR_M_S, -FREINE_MAX, AVANCE_MAX) * doseDuRecul * consignes.vitesseSentie * (vue.auSol ? 1 : EN_L_AIR), VIENT_L_AVANCE, dt)
    const travers = this.vitesseZ * Math.sin(this.lacet) - this.vitesseX * Math.cos(this.lacet)
    const decalage = adoucir(this.decalage, Math.sign(travers) * palier(...DE_TRAVERS, Math.abs(travers)) * DECALE * dose, VIENT_LE_DECALAGE, dt)
    // Un perso qui la veut plus près garde le dernier mot.
    const plusLoin = consignes.recule < 0 ? 0 : PLUS_LOIN * grise * doseDuRecul
    const voulu = this.reculVoulu(reglages, vitesse) + (consignes.recule + plusLoin) * this.cadre.zoom.valeur
    const recul = (this.loin = adoucir(this.recul, voulu, consignes.reculeVite * allure, dt) + avance)

    if (facade && versLeHaut < 0.1) this.cote = Math.sin(this.lacet - Math.atan2(-vue.appui.nx, -vue.appui.nz)) < 0 ? -1 : 1
    const lacet = this.lacet + this.cadre.tour.valeur + this.profil.valeur + this.biais * pres + DE_COTE * this.cote * Math.max(0, versLeHaut)
    const incline = (coince: number) => borner(this.tangage + this.cadre.hausse.valeur + PLUS_PLONGEE * large + PLONGEE * coince - PASSE_DESSOUS * versLeHaut, -1.2, 1.5)
    // La place se mesure d'abord là où elle serait sans passer par-dessus son épaule. La mesurer là où elle est déjà passée
    // lui ferait croire qu'il y a de la place : elle redescendrait, remonterait, et tremblerait sans fin.
    const base = incline(0)
    const detour = this.detour.avancer(this.longerLeMur(lacet, base), SE_DECALE, dt)
    const coince = palier(A_L_AISE, COINCEE, this.place.suivre(this.mesurerLeRecul(lacet + detour, base), recul, dt))
    this.cible.y = melanger(this.cible.y, Math.max(this.cible.y, vue.y + EPAULE), coince)
    const tangage = incline(coince)
    const cp = Math.cos(tangage)
    const dy = Math.sin(tangage)
    const autour = lacet + detour
    const dx = -Math.sin(autour) * cp
    const dz = -Math.cos(autour) * cp
    const libre = this.libreEnTombant(autour, tangage, vue)
    const permis = Math.min(this.permis.suivre(libre, recul, dt), this.avantLeSol)
    const distance = Math.max(DISTANCE_MIN, Math.min(recul * (1 - SE_COLLE * pres), permis))

    const claque = borner(gagne * CLAQUE_PAR_M_S, 0, CLAQUE_MAX) * dose * consignes.vitesseSentie
    const elan = Math.min(CHAMP_MAX, Math.min(18, regles.champVitesse * Math.max(0, vitesse - 7)) + PLUS_LARGE * grise * dose + claque)
    const champ = adoucir(this.champ, regles.champ + (this.portrait ? 8 : 0) + elan, 5 * allure, dt)
    this.coup = lisser(this.coup, consignes.champ, consignes.champVite, dt)
    const { aspect } = this.oeil
    const demiChamp = Math.tan(THREE.MathUtils.degToRad(champ + OUVRE * this.coup - RESSERRE * pres) / 2)
    this.oeil.fov = THREE.MathUtils.radToDeg(2 * Math.atan(demiChamp * Math.min(1, ECRAN_LARGE / aspect)))
    this.oeil.setViewOffset(aspect, 1, -this.cadre.x.valeur * aspect, this.cadre.y.valeur, aspect, 1)
    const { position } = this.oeil
    position.set(this.cible.x + dx * distance, this.cible.y + dy * distance, this.cible.z + dz * distance)
    this.temps += dt
    this.secousse *= Math.exp(-SE_CALME * dt)
    const tremble = (this.secousse * TREMBLE * this.tremblement) / 100
    position.x += Math.cos(lacet) * Math.sin(this.temps * 91) * tremble
    position.y += Math.sin(this.temps * 113) * tremble
    position.z -= Math.sin(lacet) * Math.sin(this.temps * 91) * tremble
    // Le panoramique ne change que l'image : les commandes suivent toujours là où le joueur a tourné.
    const pan = Math.atan(2 * decalage * aspect * Math.tan(THREE.MathUtils.degToRad(this.oeil.fov) / 2))
    const [sx, sz] = [Math.sin(lacet + pan), Math.cos(lacet + pan)]
    // Quand il tombe plus vite qu'elle, elle baisse les yeux ce qu'il faut pour que ses pieds restent dans l'image.
    const pieds = Math.atan2(vue.y - position.y, Math.max(0.1, (vue.x - position.x) * sx + (vue.z - position.z) * sz))
    const bas = Math.atan(PIEDS_AU_PLUS_BAS * Math.tan(THREE.MathUtils.degToRad(this.oeil.fov) / 2))
    const regard = Math.min(-tangage, pieds + bas)
    this.oeil.lookAt(position.x + sx * Math.cos(regard), position.y + Math.sin(regard), position.z + sz * Math.cos(regard))
    this.oeil.updateMatrixWorld()
  }

  /** La place d'un point de la ville dans l'image, de 0 à 1 depuis le coin en haut à gauche. Null s'il est derrière elle. */
  situer(x: number, y: number, z: number): { x: number; y: number } | null {
    POINT.set(x, y, z).project(this.oeil)
    return POINT.z < 1 ? { x: (POINT.x + 1) / 2, y: (1 - POINT.y) / 2 } : null
  }

  private get portrait(): boolean {
    return this.oeil.aspect < 0.8
  }

  private reculVoulu({ camera }: Reglages, vitesse: number): number {
    return (camera.distance * (this.portrait ? 1.33 : 1) + Math.min(3, camera.recul * vitesse)) * this.cadre.zoom.valeur * (1 + AU_LARGE * this.large.valeur)
  }

  /** Sans regard du joueur, la caméra se replace doucement derrière la course. */
  private revenirDerriere(vue: Vue, reglages: Reglages, tientLeRegard: boolean, dt: number): void {
    this.depuisRegard += dt
    const rampe = borner((this.depuisRegard - DELAI_RETOUR) / RAMPE_RETOUR, 0, 1)
    let voulu = 0
    if (rampe > 0 && vue.vitesse >= 1.5 && reglages.camera.retour !== 0) {
      const ecart = angleCourt(Math.atan2(vue.vx, vue.vz) - this.lacet)
      const allure = Math.min(1, vue.vitesse / Math.max(1, reglages.course.croisiere))
      // Le sinus la laisse tranquille quand il court droit vers elle.
      voulu = reglages.camera.retour * Math.sin(ecart) * allure * rampe
      if (!tientLeRegard) this.tangage = lisser(this.tangage, TANGAGE_REPOS, 0.8 * rampe * allure, dt)
    }
    // Sa vitesse rejoint celle voulue. Le tour fait pendant ce temps est calculé exactement, quel que soit le nombre d'images.
    const vivacite = PREND_LE_TOUR * allureDe(reglages.camera.souplesse)
    const reste = Math.exp(-vivacite * dt)
    this.lacet += voulu * dt + ((this.tourneSeul - voulu) * (1 - reste)) / vivacite
    this.tourneSeul = voulu + (this.tourneSeul - voulu) * reste
  }

  /** De combien tourner autour de lui pour que cette ligne-là soit vue au moins de cet angle, par le plus court. */
  sEcarter(ex: number, ez: number, angle: number): number {
    const ecart = angleCourt(Math.atan2(ex, ez) - this.lacet - this.profil.valeur)
    const vu = Math.abs(ecart)
    return (ecart < 0 ? -1 : 1) * (vu - borner(vu, angle, Math.PI - angle))
  }

  /** Le point visé traîne un peu derrière lui, ou le dépasse quand il s'arrête net : on le sort des murs, sans à-coup. */
  private retenirLaCible(vue: Vue, hauteur: number, dt: number): void {
    const { cible, retenue } = this
    cible.set(this.x.valeur, this.y.valeur, this.z.valeur)
    const ox = vue.x
    const oy = vue.y + Math.min(hauteur, 1.2)
    const oz = vue.z
    const [ex, ey, ez] = [cible.x - ox, cible.y - oy, cible.z - oz]
    const ecart = Math.hypot(ex, ey, ez)
    const impact = ecart < 0.05 ? null : this.terrain.rayon(ox, oy, oz, ex / ecart, ey / ecart, ez / ecart, ecart + 0.1, gene)
    // La part du chemin qu'il faut lui retirer.
    const trop = impact ? 1 - Math.max(0, impact.distance - 0.1) / ecart : 0
    retenue.set(lisser(retenue.x, -ex * trop, RETENUE, dt), lisser(retenue.y, -ey * trop, RETENUE, dt), lisser(retenue.z, -ez * trop, RETENUE, dt))
    cible.add(retenue)
  }

  /**
   * Un mur lui coupe la vue de biais, comme quand il court dessus : elle se décale pour le longer.
   * Sans ça, elle viendrait se coller au perso. Renvoie l'angle à ajouter autour de lui.
   */
  private longerLeMur(lacet: number, tangage: number): number {
    const [cp, dy] = [Math.cos(tangage), Math.sin(tangage)]
    const { x, y, z } = this.cible
    const [ax, az] = [-Math.sin(lacet), -Math.cos(lacet)]
    let mur: Impact | null = null
    let ecart = 0
    for (const cote of [0, LARGEUR, -LARGEUR]) {
      const [ox, oz] = [-az * cote, ax * cote]
      const impact = this.terrain.rayon(x + ox, y, z + oz, ax * cp, dy, az * cp, mur?.distance ?? this.loin + MARGE_MUR, gene)
      if (!impact || Math.abs(impact.ny) > 0.5) continue
      mur = impact
      ecart = -((ox + ax * cp * impact.distance) * impact.nx + (oz + az * cp * impact.distance) * impact.nz)
    }
    if (!mur) return 0
    // L'angle entre son recul et le mur : celui d'aujourd'hui, et celui qui la garderait à bonne distance.
    const vers = Math.asin(borner(-(ax * mur.nx + az * mur.nz), -1, 1))
    const voulu = Math.asin(borner((ECART_DU_MUR - ecart) / (this.loin * cp), -1, 1))
    const angle = vers + voulu
    // Trop de biais, se décaler ne suffirait pas : elle s'approche.
    const detour = Math.sign(az * mur.nx - ax * mur.nz) * angle * palier(2 * DETOUR, DETOUR, angle)
    const gagne = this.mesurerLeRecul(lacet + detour, tangage) - this.mesurerLeRecul(lacet, tangage)
    return detour * palier(0, GAGNE, gagne)
  }

  /** La place derrière lui, et s'il tombe vite, celle qu'il y aura un instant plus loin sur sa lancée. */
  private libreEnTombant(lacet: number, tangage: number, { x, y, z, vx, vy, vz, auSol }: Vue): number {
    let temps = auSol ? 0 : ANTICIPE * palier(9, 16, -vy)
    let ensuite = Infinity
    if (temps > 0) {
      // Il ne tombera pas plus bas que ce qu'il a sous les pieds.
      const sol = this.terrain.rayon(x, y + 0.1, z, 0, -1, 0, 0.1 - vy * temps, gene)
      if (sol) temps = Math.max(0, sol.distance - 0.1) / -vy
      const [ax, ay, az] = [vx * temps, vy * temps, vz * temps]
      this.cible.x += ax
      this.cible.y += ay
      this.cible.z += az
      ensuite = this.mesurerLeRecul(lacet, tangage)
      this.cible.x -= ax
      this.cible.y -= ay
      this.cible.z -= az
    }
    // Mesurée là où il est en dernier : le sol à ne pas traverser est celui de maintenant.
    return Math.min(this.mesurerLeRecul(lacet, tangage), ensuite)
  }

  private ressorti(solide: Solide, x: number, y: number, z: number, dx: number, dy: number, dz: number): boolean {
    return this.terrain.rayon(x, y, z, dx, dy, dz, RASE, (autre) => autre === solide) !== null
  }

  /** Jusqu'où reculer sans entrer dans un mur. */
  private mesurerLeRecul(lacet: number, tangage: number): number {
    const cx = Math.cos(lacet)
    const cz = -Math.sin(lacet)
    const [dx, dy, dz] = [cz * Math.cos(tangage), Math.sin(tangage), -cx * Math.cos(tangage)]
    let libre = this.loin
    this.avantLeSol = Infinity
    for (const [cote, haut] of ECARTS) {
      const ox = this.cible.x + cx * cote
      const oy = this.cible.y + haut
      const oz = this.cible.z + cz * cote
      const impact = this.terrain.rayon(ox, oy, oz, dx, dy, dz, this.loin + MARGE_MUR, gene)
      if (!impact) continue
      // Au milieu, il ne fait que raser s'il est déjà ressorti de ce solide à cette distance : en revenant de là, on le retrouve.
      if (impact.distance < RASE && (cote !== 0 || haut !== 0 || this.ressorti(impact.solide, ox + dx * RASE, oy + dy * RASE, oz + dz * RASE, -dx, -dy, -dz))) continue
      libre = Math.min(libre, impact.distance - MARGE_MUR)
      if (impact.ny > 0.5) this.avantLeSol = Math.min(this.avantLeSol, impact.distance - MARGE_SOL)
    }
    return Math.max(DISTANCE_MIN, libre)
  }
}

const POINT = new THREE.Vector3()
