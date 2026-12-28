import * as THREE from 'three'
import type { Perso } from '../../../../affichage/perso'
import type { Loge } from '../../../../affichage/loge'
import { borner, hasard, melanger, palier } from '../../../../commun/maths'
import type { Main } from '../bras'
import { Fibres } from './fibres'
import { LECTURES, repos } from './gestes'
import { Muscle } from './muscle'

/** Fibres par bras : les premières font le cœur, violet, qui luit entre les autres. Les dernières sont fines et s'écartent un peu. Points le long de chacune. */
const [FIBRES, COEUR, FOLLES, ANNEAUX] = [17, 4, 2, 60]
/** Points du chemin que suivent toutes les fibres d'un bras, de l'épaule au bout. */
const CHEMIN = 64
/** Enroulées autour de quelqu'un : le rayon, en mètres, les tours, sur quelle hauteur, et la part du chemin qu'elles y passent. */
const [AUTOUR, TOURS, LIGOTE, TENU] = [0.27, 1.4, 0.5, 0.36]
/** Son bras droit ou gauche au repos, de l'épaule au bout, en mètres : plus long, le faisceau s'amincit. */
const NATUREL = 1.08

/** Gorgées d'encre, chacune grossit de cette part. */
const GROSSIT = 0.55

/** Celui qu'elles frappent ou qu'elles tiennent. */
export interface Cible {
  /** Où elles visent, et son axe, des pieds à la tête : elles s'enroulent autour. */
  readonly vise: THREE.Vector3
  readonly debout: THREE.Vector3
}

/** Un de ses bras devenu tentacules : des fibres qui se tressent le long d'un même chemin, et se séparent en crochets au bout. */
export class Tentacules {
  /** Leur bout, pour les traits et les éclairs. */
  readonly bout = new THREE.Vector3()
  /** De 0 à 1 : l'encre que son coup lourd y a ramassée. */
  gorgee = 0
  /** Tant de fois plus épaisses : en boss, elles doivent se lire d'un bout à l'autre d'un toit. */
  epaisseur = 1
  private readonly fibres: Fibres
  private readonly brins: { angle: number; loin: number; fin: number; onde: number; gros: number; crochet: number; tard: number; ouvre: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  /** Le chemin, et deux directions en travers en chacun de ses points. */
  private readonly chemin = Array.from({ length: CHEMIN }, () => ({ ici: new THREE.Vector3(), cote: new THREE.Vector3(), dessus: new THREE.Vector3(), loin: 0 }))
  /** Rien n'a encore poussé : sans ça, ses bras seraient cachés avant qu'elles sortent. */
  private readonly geste = { ...repos(), pousse: 0 }
  private readonly muscle: Muscle
  private readonly os: THREE.Object3D[]
  private readonly sens: number
  private readonly courbe: THREE.CatmullRomCurve3
  private temps = 0

  constructor(loge: Loge, perso: Perso, private readonly cote: Main) {
    this.os = ['bras', 'main'].map((nom) => perso.os(nom + cote))
    this.sens = cote === 'G' ? 1 : -1
    this.muscle = new Muscle(this.sens * 1.3)
    this.courbe = new THREE.CatmullRomCurve3(this.muscle.points)
    const tirage = hasard(cote === 'G' ? 21 : 58)
    const entre = (min: number, max: number) => min + (max - min) * tirage()
    this.brins = Array.from({ length: FIBRES }, (_, n) => {
      const folle = n >= FIBRES - FOLLES
      return {
        angle: n < COEUR ? (n / COEUR) * Math.PI * 2 : ((n + entre(-0.55, 0.55)) / (FIBRES - COEUR - FOLLES)) * Math.PI * 2,
        loin: folle ? entre(1.2, 1.6) : n < COEUR ? 0.5 : entre(0.88, 1.12),
        // Quelques-unes finissent en chemin et se détachent en crochet. Les autres vont jusqu'à la pointe.
        fin: folle ? entre(0.5, 0.85) : n < COEUR ? entre(0.86, 0.95) : n % 4 ? entre(0.96, 1) : entre(0.6, 0.85),
        onde: entre(0, 6.3),
        gros: folle ? entre(0.008, 0.011) : n < COEUR ? 0.044 : entre(0.017, 0.032),
        crochet: entre(0.6, 1.2),
        tard: tirage(),
        ouvre: entre(0.35, 1),
      }
    })
    this.fibres = new Fibres(loge, FIBRES, ANNEAUX, (n) => n < COEUR)
  }

  effacer(): void {
    this.geste.pousse = 0
    this.muscle.effacer()
    this.fibres.montrer(false)
  }

  /** De 0 à 1 : combien elles ont remplacé son bras. */
  get sorties(): number {
    return this.geste.pousse
  }

  /** `animation` : son nom, et où elle en est, de 0 à 1. Sans geste à elles, elles se tiennent en garde. `sol` : la hauteur du sol sous lui. `pousse` : de 0, son bras, à 1. */
  avancer(animation: string, u: number, cible: Cible | null, sol: number, pousse: number, dt: number): void {
    const { geste } = this
    ;(LECTURES[animation] ?? LECTURES['Garde tentacules']!)[this.cote](u, geste)
    geste.pousse *= pousse
    if (geste.pousse <= 0) return this.effacer()
    this.temps += dt
    const [epaule, main] = this.os.map((os, i) => PLACES[i]!.setFromMatrixPosition(os.matrixWorld)) as [THREE.Vector3, THREE.Vector3]
    if (cible) geste.long = melanger(geste.long, epaule.distanceTo(cible.vise) + geste.long, geste.atteint)
    // Son bras n'a plus ni coude ni poignet : il ne donne que l'épaule et l'élan.
    this.muscle.avancer(epaule, main.sub(epaule).normalize(), geste, cible?.vise ?? null, sol, dt)
    this.tracer(cible)
    this.reperer()
    this.brins.forEach((_, n) => this.tresser(n, cible))
    this.fibres.montrer(true)
    this.bout.copy(this.chemin[CHEMIN - 1]!.ici)
  }

  /** Le long du muscle. Enroulé, il finit en spirale. */
  private tracer(cible: Cible | null): void {
    const tenu = cible ? TENU * this.geste.enroule : 0
    this.chemin.forEach(({ ici }, i) => {
      const s = i / (CHEMIN - 1)
      this.courbe.getPoint(Math.min(1, s / (1 - tenu)), ici)
      if (cible && s > 1 - tenu) this.enrouler(cible, (s - 1 + tenu) / tenu, ici)
    })
  }

  private enrouler({ vise, debout }: Cible, tour: number, ici: THREE.Vector3): void {
    const angle = Math.atan2(PLACES[0]!.x - vise.x, PLACES[0]!.z - vise.z) + this.sens * tour * TOURS * Math.PI * 2
    const large = AUTOUR * palier(0, 0.12, tour)
    ici.set(Math.sin(angle) * large, this.sens * (tour - 0.5) * 0.16, Math.cos(angle) * large).applyQuaternion(PENCHE.setFromUnitVectors(HAUT, debout)).add(vise)
  }

  /** Deux directions en travers du chemin, qui se transportent d'un point à l'autre sans jamais se vriller. */
  private reperer(): void {
    COTE.set(0, 0, 1)
    this.chemin.forEach((point, i) => {
      const avant = this.chemin[Math.max(0, i - 1)]!
      SENS.subVectors(this.chemin[Math.min(CHEMIN - 1, i + 1)]!.ici, avant.ici).normalize()
      point.loin = i === 0 ? 0 : avant.loin + avant.ici.distanceTo(point.ici)
      COTE.addScaledVector(SENS, -COTE.dot(SENS))
      if (COTE.lengthSq() < 1e-6) COTE.set(SENS.y, SENS.z, SENS.x)
      point.cote.copy(COTE.normalize())
      point.dessus.crossVectors(SENS, COTE)
    })
  }

  private tresser(n: number, cible: Cible | null): void {
    const { angle, loin, fin, onde, gros, crochet, tard, ouvre } = this.brins[n]!
    const { vrille, enroule, gerbe, pousse, front, long } = this.geste
    const { temps, chemin } = this
    const folle = n >= FIBRES - FOLLES
    const etage = ((n * 7) % FIBRES) / (FIBRES - 1) - 0.5
    // Elles ne poussent pas toutes ensemble : quelques-unes crèvent le bras d'abord, les autres les rattrapent.
    const mince = melanger(1, Math.sqrt(NATUREL / Math.max(NATUREL, long)), 0.35) * (1 + GROSSIT * this.gorgee) * this.epaisseur
    const poussee = borner(pousse * 1.45 - 0.45 * tard, 0, 1)
    this.points.forEach((point, a) => {
      const s = a / (ANNEAUX - 1)
      // Le bout de celles qui s'arrêtent en chemin revient en arrière : un crochet.
      const libre = fin < 0.86 && n >= COEUR ? palier(0.55, 1, s) * (1 - vrille) * (1 - 0.7 * enroule) : 0
      const ou = fin * poussee * (s - 0.05 * libre * libre) * (CHEMIN - 1)
      const i = Math.min(CHEMIN - 2, Math.floor(ou))
      const [ici, apres] = [chemin[i]!, chemin[i + 1]!]
      const metres = melanger(ici.loin, apres.loin, ou - i)
      // Large à l'épaule comme son bras, puis toujours plus fin, jusqu'à une seule pointe. Allongé, il s'amincit.
      const part = ou / (CHEMIN - 1)
      const faisceau = 0.112 * mince * (1 - melanger(0.95, 0.2, enroule) * palier(-0.35, 0.96, part)) * (1 - 0.35 * vrille)
      const tourne = angle + metres * melanger(2.6, 9, vrille) * (1 - 0.8 * gerbe) - temps * melanger(0.5, 16, vrille) * (1 - gerbe) + 0.5 * Math.sin(metres * 4 + onde + temps * 1.3)
      const griffe = libre ** 1.5 * 0.13 * crochet
      // En gerbe, chacune part de son côté et se recourbe. Raidies, elles ne s'ouvrent qu'au bout : derrière celui qu'elles ont percé.
      const eclot = gerbe * ouvre * melanger(0.62, 0.95, front) * palier(melanger(0.5, 0.72, front), 1.12, s) * (1 + 0.25 * Math.sin(s * 9 + onde + temps * 7))
      const ecart = faisceau * loin * (1 - 0.75 * enroule * palier(0.5, 0.68, part)) * (folle ? Math.sin(Math.PI * s) ** 0.7 * (1 + 0.3 * Math.sin(metres * 4 + onde)) * (1 - 0.6 * vrille) : 1) + griffe + eclot
      point.lerpVectors(ici.ici, apres.ici, ou - i)
      point.addScaledVector(ici.cote, Math.cos(tourne) * ecart).addScaledVector(ici.dessus, Math.sin(tourne) * ecart)
      // Autour de quelqu'un, chacune le ligote à sa hauteur, des genoux aux épaules.
      if (cible) point.addScaledVector(cible.debout, enroule * palier(0.4, 0.66, part) * LIGOTE * etage)
    })
    // L'encre y monte par vagues, de l'épaule vers le bout.
    const plein = Math.min(1, poussee * 3)
    this.fibres.poser(n, this.points, (s) => gros * plein * mince * (0.88 + 0.2 * Math.sin(s * 11 + onde - temps * 5)) * melanger(0.5, 1, palier(0, 0.05, s)) * (1 - melanger(0.8, 0.5, enroule) * palier(0.3, 1, s * fin)) * (1 - palier(0.75, 1, s) * 0.8) + 0.0028 * plein)
  }
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE] = [vecteur(), vecteur()]
const PLACES = [vecteur(), vecteur()]
const HAUT = new THREE.Vector3(0, 1, 0)
const PENCHE = new THREE.Quaternion()
