import * as THREE from 'three'
import { type Animations, cote, EN_DOUBLE } from '../../../affichage/animations'
import type { Moule } from '../../../affichage/moule'
import { borner, melanger, palier, Ressort, retenir } from '../../../commun/maths'

/**
 * Le vol, calculé. Huit poses fixes, une image chacune, et rien d'animé entre elles : sa vitesse, sa pente et ses virages disent à chaque instant
 * combien il y a de chacune. Le reste vient tout seul : il s'aligne sur sa route (`couche`), il tourne (`assiette.ts`), et ses membres traînent (`corps-souple.ts`).
 * Pour changer le style du vol, il suffit de changer une pose ici : un nom d'animation, et à quel moment la prendre, de 0 à 1.
 */
const POSES = {
  /** Une explosion le pousse : les jambes soufflées derrière, les bras en arrière. */
  poussee: ['Vol poussee', 0],
  /** À plat, porté par ses mains. */
  plat: ['Vol a plat', 0],
  /** Lancé à fond : tout le corps s'allonge. */
  allonge: ['File a fond', 0],
  /** Droit vers le ciel. */
  montee: ['Fusee', 0.2],
  /** Il roule autour de sa route, serré sur lui-même. Plonger tout droit, c'est `plongee.ts`, par-dessus la pose allongée. */
  vrille: ['Vol vrille', 0],
  /** Avant de tourner, son bras gauche se ramasse sous lui, puis part sur le côté : sa paume explose. En miroir, c'est le droit. */
  arme: ['Vol arme', 0],
  lance: ['Vol lance', 0],
  /** Roulé en boule : il tourne. */
  groupe: ['Culbute', 0.3],
  /** Les jambes devant, il se retient. */
  freine: ['Vol freinage', 0],
  /** Un pied cherche où se poser. */
  arrive: ['Bond', 0.8],
} as const satisfies Record<string, readonly [string, number]>
type Pose = keyof typeof POSES
const NOMS = Object.keys(POSES) as Pose[]
/** Dans un virage, sa jambe du dehors s'ouvre. */
const VIRAGE = 'File virage'

/** Une animation ne donne qu'une image à la fois : deux poses tirées de la même ont chacune leur copie. */
const clipDe = (pose: Pose): string => (NOMS.find((autre) => POSES[autre][0] === POSES[pose][0]) === pose ? POSES[pose][0] : POSES[pose][0] + EN_DOUBLE)
/** Ses poses dessinées dans Blender (`poses-de-vol.glb`) : elles ont leurs propres doigts. */
export const DESSINEES: readonly string[] = NOMS.map(clipDe).filter((nom) => nom.startsWith('Vol ')).flatMap((nom) => (nom === 'Vol arme' || nom === 'Vol lance' ? [nom, cote(nom, true)] : [nom]))
/** Les copies à préparer avec ses autres animations. */
export const COPIES: readonly string[] = NOMS.map(clipDe).filter((nom) => nom.endsWith(EN_DOUBLE))

/** La vivacité avec laquelle une pose vient, selon ce qui l'amène. */
const [VIENT, CLAQUE] = [13, 30]
/** Il monte, ou plonge, entre ces deux pentes, en radians. */
const [MONTE, PLONGE] = [[0.45, 1.15], [0.35, 1]] as const
/** Après une explosion, sa poussée se voit ce temps-là, en secondes. Il reprend son vol ramassé, et l'arrête les jambes devant, pendant ceux-ci. */
const [POUSSE, REPREND, ARRETE] = [0.13, 0.16, 0.66]
/** Il prépare son arrivée entre ces deux temps avant le bord, en secondes. */
const ARRIVE = [0.3, 0.07] as const
/** De combien son corps s'aligne sur sa route : à fond en vol, un peu moins quand une explosion le jette. Il se cambre en s'arrêtant, en radians. */
const [EN_VOL, JETE, CAMBRE] = [0.93, 0.62, 0.45]

/** Lancé à fond, il ne s'allonge qu'un peu : sa pose à plat doit rester lisible. */
const A_FOND = 0.3

/** Il se couche dans sa route quand son vol dure d'un trait entre ces deux temps, en secondes. Plus court, ce n'est qu'un petit coup : il se penche déjà d'autant, en radians. Arrêté, il ne l'est presque plus. */
const [SE_COUCHE, PENCHE, PENCHE_A_PEINE] = [[0.19, 0.38], 0.8, 0.1] as const
/** Mais à force de petits coups, il prend de l'élan et se penche encore, jusque-là, en radians. À cette vivacité : lente, sinon il balance à chaque coup. */
const [INCLINE, SE_PENCHE] = [1.1, 3.2]
/** Ce que son élan gagne à chaque coup, gagne par seconde de vol, et perd par seconde entre deux. */
const [PAR_COUP, EN_VOLANT, SE_PERD] = [0.13, 1.2, 0.45]
/** Un vol un peu plus long l'a couché : entre deux coups, il se relève à cette vitesse, en parts par seconde. */
const SE_RELEVE = 1.5
/** Un vol qui finit par une figure a duré au moins ça d'un trait, en secondes. */
const D_UN_TRAIT = 0.5
/** Il plonge au moins avec cette pente-là, en radians. */
const TETE_EN_BAS = -1.1
/** Il passe de sa montée à sa chute entre ces deux vitesses vers le bas, en m/s. À plat, il garde la tête un peu plus basse, en radians. Il se retient presque debout. Et il change de posture à cette vivacité. */
const [TOMBE, A_PLAT, SE_DRESSE, CHANGE] = [[-4, 1], -0.32, 0.85, 8] as const

/** Ce qui lui arrive, à cette image. */
export interface EnVol {
  /** Il vole de ses mains. Sinon, une explosion l'a jeté, ou il finit de s'arrêter. */
  readonly vol: boolean
  readonly vx: number
  readonly vy: number
  readonly vz: number
  /** À quel point il vire, de -1 à 1, et s'allonge, de 0 à 1 : voir `filee.ts`. */
  readonly vire: number
  readonly fond: number
  /** Il tourne par-dessus lui-même, ou autour de sa route : à quel point, de 0 à 1. */
  readonly salto: number
  /** Le joueur règle sa chute : il pique la tête en bas, ou se retient de ses paumes, de 0 à 1. Ni l'un ni l'autre : il tombe à plat. Null : sa route décide. */
  readonly chute?: { readonly pique: number; readonly freine: number } | null
  readonly vrille: number
  /** Ce qui lance sa vrille : son bras armé, puis tendu, de 0 à 1, à quelle vivacité, et si c'est le droit. */
  readonly bras: { readonly arme: number; readonly lance: number; readonly vivacite: number; readonly main: 1 | -1 }
  /** Le temps avant le bord où il va. Null : rien ne l'attend. */
  readonly reste: number | null
  /** Il tend ses paumes devant lui pour se freiner à un bord, de 0 à 1. */
  readonly seFreine: number
  /** Une explosion le tient encore. */
  readonly tenu: boolean
  /** Il part à reculons. */
  readonly recule: boolean
}

/** De combien chaque pose penche déjà d'elle-même, des pieds à la tête, en radians. */
const penchees = retenir((moule: Moule): Record<Pose | 'virage', number> => {
  const { modele } = moule.tirer()
  const mixeur = new THREE.AnimationMixer(modele)
  const ou = (nom: string) => modele.getObjectByName(nom)!.getWorldPosition(new THREE.Vector3())
  const mesurer = (clip: string, place: number): number => {
    const geste = moule.animations.get(clip)!
    mixeur.stopAllAction()
    mixeur.clipAction(geste).reset().play()
    mixeur.setTime(place * geste.duration)
    modele.updateMatrixWorld(true)
    const axe = ou('tete').sub(ou('piedG').add(ou('piedD')).multiplyScalar(0.5))
    return Math.atan2(axe.z, axe.y)
  }
  return { ...Object.fromEntries(NOMS.map((pose) => [pose, mesurer(...(POSES[pose] as unknown as [string, number]))])), virage: mesurer(VIRAGE, 0) } as Record<Pose | 'virage', number>
})

export class PosesDeVol {
  private readonly parts = Object.fromEntries(NOMS.map((pose) => [pose, new Ressort()])) as Record<Pose, Ressort>
  private readonly virage = new Ressort()
  private readonly tombe = new Ressort()
  private readonly pique = new Ressort()
  private readonly retient = new Ressort()
  private readonly penche: Record<Pose | 'virage', number>
  private depuisPoussee = Infinity
  private depuisReprise = Infinity
  private depuisArret = Infinity
  /** À quel point il vole pour de bon, de 0 à 1 : un petit coup ne le couche pas. */
  private fort = 1
  /** Il enchaîne de petits coups : l'élan qu'ils lui donnent, de 0 à 1, et de combien il le penche, en radians. */
  private elan = 0
  private readonly incline = new Ressort(PENCHE)
  /** Il se ramasse en repartant : pas quand il ne fait que reprendre son vol. */
  private ramasse = false
  /** De combien il est plus droit que sa route : sa tête, dessinée pour un vol à plat, regarderait le ciel d'autant. En radians. */
  redresse = 0
  /** Ce qui vient de s'arrêter n'était qu'un petit coup : il n'a rien à freiner. */
  private leger = false
  /** À quel point il plonge la tête la première, de 0 à 1. */
  plonge = 0
  /** À quel point il tombe à plat ventre, porté par l'air, de 0 à 1. */
  plane = 0
  /** De combien pencher tout son corps vers l'avant pour qu'il suive sa route, en radians. */
  couche = 0

  constructor(moule: Moule) {
    this.penche = penchees(moule)
  }

  oublier(): void {
    for (const ressort of [...Object.values(this.parts), this.virage, this.tombe, this.pique, this.retient]) ressort.poser(0)
    this.depuisPoussee = this.depuisReprise = this.depuisArret = Infinity
    this.couche = this.elan = this.plonge = this.plane = 0
    this.leger = this.ramasse = false
    this.redresse = 0
    this.incline.poser(PENCHE)
  }

  /** À quel point il vole par petits coups, de 0 à 1. */
  get petit(): number {
    return this.depuisPoussee < 0.3 || (this.sArrete && !this.leger) ? 0 : 1 - this.fort
  }

  /** Une explosion le jette. Il se remet à voler. Il arrête. */
  pousser(): void {
    this.fort = 1
    this.depuisPoussee = 0
    this.depuisArret = Infinity
  }

  /** Il vient de voler assez longtemps d'un trait pour finir par une figure : entre deux petits coups, il n'en fait pas. */
  get volait(): boolean {
    return this.depuisReprise > D_UN_TRAIT
  }

  /** `lance` : il filait déjà, sa route le couche tout de suite. `enchaine` : il n'a pas quitté ses poses de vol depuis le coup d'avant, il en garde l'élan et la posture. */
  reprendre(lance: boolean, enchaine: boolean): void {
    if (!enchaine) {
      this.elan = 0
      this.incline.poser(PENCHE)
    }
    this.elan = Math.min(1, this.elan + PAR_COUP)
    this.fort = lance ? 1 : enchaine ? this.fort : 0
    this.ramasse = lance
    this.leger = false
    this.depuisReprise = 0
    this.depuisArret = Infinity
  }

  arreter(): void {
    this.leger = !this.volait
    this.depuisArret = 0
  }

  /** Il finit de s'arrêter. */
  get sArrete(): boolean {
    return this.depuisArret < ARRETE
  }

  /** Entre deux petits coups, il garde sa posture : ce n'est pas encore une chute. */
  get entreDeuxCoups(): boolean {
    return this.leger && this.sArrete
  }

  /** Dose ses poses et les donne à ses animations. */
  avancer(animations: Animations, { vol, vx, vy, vz, vire, fond, salto, chute = null, vrille, bras, reste, seFreine, tenu, recule }: EnVol, dt: number): void {
    this.depuisPoussee = tenu ? 0 : this.depuisPoussee + dt
    this.depuisReprise += dt
    this.depuisArret += dt
    if (vol) this.fort = Math.max(this.fort, palier(...SE_COUCHE, this.depuisReprise))
    else if (this.leger) this.fort = Math.max(0, this.fort - SE_RELEVE * dt)
    this.elan = borner(this.elan + (vol ? EN_VOLANT : -SE_PERD) * dt, 0, 1)
    const { fort, leger } = this
    const allure = Math.hypot(vx, vz)
    const route = Math.atan2(vy, allure)
    // Sa montée finie, c'est ce que le joueur demande qui le penche, et plus sa route : sinon il tomberait toujours la tête la première.
    // S'il veut piquer, c'est dès le sommet : son salto finit droit dans son piqué.
    const tombe = this.tombe.avancer(chute ? Math.max(palier(...TOMBE, -vy), chute.pique * palier(TOMBE[0], 0, -vy)) : 0, CHANGE, dt)
    const pique = this.pique.avancer(chute?.pique ?? 0, CHANGE, dt) * tombe
    const retient = this.retient.avancer(chute?.freine ?? 0, CHANGE, dt) * tombe
    const pente = melanger(melanger(route, Math.max(route, A_PLAT), tombe), Math.min(route, TETE_EN_BAS), pique)
    // Le joueur règle sa chute : lâcher son vol ne le freine plus, il reste couché. C'est tirer en arrière qui le retient.
    const arrete = this.sArrete && !leger && !chute ? (1 - palier(0.3, 1, this.depuisArret / ARRETE)) * fort : 0
    // Arrêtée, elle est droite et le reste : sa route ne la recouche pas avant sa chute.
    const finit = this.sArrete && !vol && !leger && !chute ? 1 - tombe : 0
    const arrive = reste === null ? 0 : palier(...ARRIVE, reste)
    // D'abord ce qui presse, puis ce qui reste pour la route.
    const but = {} as Record<Pose, number>
    let libre = 1
    const prendre = (pose: Pose, part: number) => {
      but[pose] = (but[pose] ?? 0) + libre * part
      libre *= 1 - part
    }
    prendre('freine', seFreine)
    prendre('arrive', arrive)
    prendre('arme', bras.arme)
    prendre('lance', bras.lance)
    prendre('freine', recule && this.depuisPoussee < 0.28 ? 0.9 : Math.max(arrete * (1 - tombe), retient))
    prendre('poussee', tenu ? 1 : 1 - palier(POUSSE * 0.4, POUSSE, this.depuisPoussee))
    // Son arrêt la laisse retomber : elle reste droite, les jambes dessous. Un petit coup garde la pose à plat, redressée : `petits-coups.ts` la fait vivre.
    prendre('montee', finit * 0.85)
    const petit = chute ? 0 : 1 - Math.max(fort, finit, arrete, tombe)
    prendre('groupe', Math.max(salto, vol && this.ramasse ? 0.55 * fort * (1 - palier(REPREND * 0.4, REPREND, this.depuisReprise)) : 0))
    prendre('vrille', vrille)
    prendre('plat', petit)
    const descend = palier(...PLONGE, -pente)
    this.plonge = libre * descend
    prendre('allonge', descend)
    this.plane = libre * tombe
    prendre('montee', palier(...MONTE, pente))
    prendre('allonge', vol || (leger && !chute) ? fond * A_FOND : palier(14, 24, Math.hypot(allure, vy)) * melanger(1, A_FOND, tombe))
    prendre('plat', 1)

    const vite = seFreine > 0 || this.depuisPoussee < 0.1 || this.depuisReprise < 0.1 || this.depuisArret < 0.1 ? CLAQUE : VIENT
    const viragePart = this.virage.avancer(borner(vire, -1, 1) * (1 - arrive) * (1 - salto) * 0.85, VIENT, dt)
    let total = 0
    const presse = bras.arme + bras.lance > 0 ? bras.vivacite : 0
    for (const pose of NOMS) total += Math.max(0, this.parts[pose].avancer(but[pose] ?? 0, Math.max(vite, presse), dt))
    let penche = 0
    for (const pose of NOMS) {
      const part = (Math.max(0, this.parts[pose].valeur) / (total || 1)) * (1 - Math.abs(viragePart))
      const piste = animations.piste(cote(clipDe(pose), (pose === 'arme' || pose === 'lance') && bras.main < 0))
      piste.but = part
      piste.place = POSES[pose][1]
      penche += part * this.penche[pose]
    }
    for (const aDroite of [false, true]) {
      const piste = animations.piste(cote(VIRAGE, aDroite))
      piste.but = Math.max(0, aDroite ? -viragePart : viragePart)
      piste.place = 0
    }
    penche += Math.abs(viragePart) * this.penche.virage

    // Son corps va des pieds à la tête dans le sens de sa route. Il se redresse pour se poser, et se cambre pour s'arrêter.
    const aligne = (Math.PI / 2 - pente) * melanger(vol ? EN_VOL : JETE, 1, pique)
    const debout = Math.max(arrive, seFreine, finit, salto * (1 - tombe), retient * SE_DRESSE, tenu ? 0.6 : 0)
    const incline = this.incline.avancer(Math.min(melanger(PENCHE, INCLINE, this.elan), Math.max(PENCHE_A_PEINE, aligne)), SE_PENCHE, dt)
    // Il tourne autour de sa route : dès que son bras s'arme, il s'y couche. Redressé, il ferait la roue.
    const roule = bras.arme + bras.lance + vrille > 0 ? 1 : 0
    const suit = melanger(finit ? PENCHE_A_PEINE : incline, aligne * (1 - debout) - CAMBRE * arrete * (1 - tombe), Math.max(fort, arrive, tombe, roule, chute ? 1 : 0))
    this.redresse = Math.max(0, aligne - suit)
    this.couche = borner(suit - penche, -2.2, melanger(2.2, 2.8, pique))
  }
}
