import * as THREE from 'three'
import { borner, hasard, melanger, palier, Ressort } from '../../commun/maths'
import type { Main } from '../bras'
import type { Perso } from '../perso'
import type { Rendu } from '../rendu'
import { Fibres } from './fibres'
import { instant, LECTURES, POINTS } from './trajets'

/** Fibres par bras : les premières font le cœur, violet, qui luit entre les autres. Les dernières sont fines et s'écartent un peu. Points le long de chacune. */
const [FIBRES, COEUR, FOLLES, ANNEAUX] = [17, 4, 2, 60]
/** Points du chemin que suivent toutes les fibres d'un bras, de l'épaule au bout. Les premiers sont sur son bras. */
const [CHEMIN, SUR_LE_BRAS] = [64, 10]
/** Enroulées autour de quelqu'un : le rayon, en mètres, les tours, sur quelle hauteur, et la part du chemin qu'elles y passent. */
const [AUTOUR, TOURS, LIGOTE, TENU] = [0.27, 1.4, 0.5, 0.36]
/** Tendues, elles se cambrent à l'opposé de là où il est emporté, de tant de secondes de sa vitesse, et de tant de mètres au plus. */
const [CAMBRE, CAMBRE_MAX] = [0.07, 0.75]
/** Au repos, elles respirent : de tant de mètres au bout. */
const SOUFFLE = 0.13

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
  private readonly fibres: Fibres
  private readonly brins: { angle: number; loin: number; fin: number; onde: number; gros: number; crochet: number; tard: number; ouvre: number }[]
  private readonly points = Array.from({ length: ANNEAUX }, () => new THREE.Vector3())
  /** Le chemin, et deux directions en travers en chacun de ses points. */
  private readonly chemin = Array.from({ length: CHEMIN }, () => ({ ici: new THREE.Vector3(), cote: new THREE.Vector3(), dessus: new THREE.Vector3(), loin: 0 }))
  /** Les cinq points du geste, dans la ville : chacun rejoint le sien au ressort, le bout en dernier. */
  private readonly ressorts = Array.from({ length: POINTS }, () => [new Ressort(), new Ressort(), new Ressort()] as const)
  private readonly geste = instant()
  private readonly os: THREE.Object3D[]
  private readonly sens: number
  private readonly courbe = new THREE.CatmullRomCurve3(Array.from({ length: 3 + POINTS }, () => new THREE.Vector3()), false, 'centripetal')
  private readonly avant = new THREE.Vector3()
  private neuf = true
  private temps = 0

  constructor(rendu: Rendu, private readonly perso: Perso, private readonly cote: Main) {
    this.os = ['bras', 'avantbras', 'main'].map((nom) => perso.os(nom + cote))
    this.sens = cote === 'G' ? 1 : -1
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
        gros: folle ? entre(0.008, 0.011) : n < COEUR ? 0.036 : entre(0.014, 0.027),
        crochet: entre(0.6, 1.2),
        tard: tirage(),
        ouvre: entre(0.35, 1),
      }
    })
    this.fibres = new Fibres(rendu, FIBRES, ANNEAUX, (n) => n < COEUR)
  }

  effacer(): void {
    this.neuf = true
    this.fibres.montrer(false)
  }

  /** `geste` : le nom de son animation, et où elle en est, de 0 à 1. `sol` : la hauteur du sol sous lui. */
  avancer(geste: string, u: number, cible: Cible | null, sol: number, dt: number): void {
    const { place } = this.perso
    const loin = cible ? Math.hypot(cible.vise.x - place.position.x, cible.vise.z - place.position.z) : 3
    LECTURES[geste]![this.cote](u, loin, this.geste)
    if (this.geste.pousse <= 0) return this.effacer()
    this.temps += dt
    this.viser(cible, sol, dt)
    this.tracer(cible, sol)
    this.reperer()
    this.brins.forEach((_, n) => this.tresser(n, cible))
    this.fibres.montrer(true)
    this.bout.copy(this.chemin[CHEMIN - 1]!.ici)
  }

  /** Place les cinq points du geste autour de lui, et les y tire au ressort. */
  private viser(cible: Cible | null, sol: number, dt: number): void {
    const { points, tendues, raide, pousse } = this.geste
    const { position, rotation } = this.perso.place
    MAIN.setFromMatrixPosition(this.os[2]!.matrixWorld)
    if (cible) {
      // Ce qu'il porte les fait plier : leur milieu reste en arrière.
      if (dt > 0) VITE.subVectors(cible.vise, this.avant).multiplyScalar(this.neuf ? 0 : -CAMBRE / dt).clampLength(0, CAMBRE_MAX)
      this.avant.copy(cible.vise)
    }
    const calme = borner(1 - (raide - 14) / 20, 0, 1)
    this.ressorts.forEach((axes, k) => {
      const part = (k + 1) / POINTS
      const cap = rotation.y + points[k * 3]!
      BUT.set(position.x + Math.sin(cap) * points[k * 3 + 1]!, position.y + points[k * 3 + 2]!, position.z + Math.cos(cap) * points[k * 3 + 1]!)
      const onde = this.temps * 1.9 - k * 1.05 + this.sens
      BUT.y += Math.sin(onde) * SOUFFLE * part * calme
      BUT.x += Math.cos(onde * 0.8) * SOUFFLE * part * calme
      if (cible && tendues > 0) BUT.lerp(DROIT.lerpVectors(MAIN, cible.vise, part).addScaledVector(VITE, Math.sin(Math.PI * part)), tendues)
      BUT.y = Math.max(BUT.y, sol + 0.05)
      const vif = raide * (1 - 0.3 * part) * (pousse < 1 ? 1.3 : 1)
      const but = [BUT.x, BUT.y, BUT.z] as const
      axes.forEach((axe, i) => (this.neuf ? axe.poser(but[i]!) : axe.avancer(but[i]!, vif, dt)))
    })
    this.neuf = false
  }

  /** La courbe passe par son épaule, son coude, sa main, puis les cinq points. Enroulées, elle finit en spirale. */
  private tracer(cible: Cible | null, sol: number): void {
    const { points } = this.courbe
    this.os.forEach((os, i) => points[i]!.setFromMatrixPosition(os.matrixWorld))
    this.ressorts.forEach((axes, k) => points[3 + k]!.set(axes[0].valeur, axes[1].valeur, axes[2].valeur))
    const bras = 2 / (points.length - 1)
    const tenu = cible ? TENU * this.geste.enroule : 0
    this.chemin.forEach(({ ici }, i) => {
      if (i < SUR_LE_BRAS) return void this.courbe.getPoint((i / (SUR_LE_BRAS - 1)) * bras, ici)
      const s = (i - SUR_LE_BRAS + 1) / (CHEMIN - SUR_LE_BRAS)
      this.courbe.getPoint(bras + (1 - bras) * Math.min(1, s / (1 - tenu)), ici)
      if (cible && s > 1 - tenu) this.enrouler(cible, (s - 1 + tenu) / tenu, ici)
      ici.y = Math.max(ici.y, sol + 0.045)
    })
  }

  private enrouler({ vise, debout }: Cible, tour: number, ici: THREE.Vector3): void {
    const angle = Math.atan2(MAIN.x - vise.x, MAIN.z - vise.z) + this.sens * tour * TOURS * Math.PI * 2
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
    const { vrille, enroule, gerbe, pousse, tendues } = this.geste
    const { temps, chemin } = this
    const folle = n >= FIBRES - FOLLES
    const etage = ((n * 7) % FIBRES) / (FIBRES - 1) - 0.5
    // Elles ne poussent pas toutes ensemble : quelques-unes crèvent le bras d'abord, les autres les rattrapent.
    const poussee = borner(pousse * 1.45 - 0.45 * tard, 0, 1)
    this.points.forEach((point, a) => {
      const s = a / (ANNEAUX - 1)
      // Le bout de celles qui s'arrêtent en chemin revient en arrière : un crochet.
      const libre = fin < 0.86 && n >= COEUR ? palier(0.55, 1, s) * (1 - vrille) * (1 - 0.7 * enroule) : 0
      const ou = fin * poussee * (s - 0.05 * libre * libre) * (CHEMIN - 1)
      const i = Math.min(CHEMIN - 2, Math.floor(ou))
      const [ici, apres] = [chemin[i]!, chemin[i + 1]!]
      const metres = melanger(ici.loin, apres.loin, ou - i)
      // Large sur l'épaule, serré au poignet, ouvert au milieu, puis effilé en une seule pointe.
      const part = ou / (CHEMIN - 1)
      const faisceau = (0.078 - 0.028 * palier(0.05, 0.22, part) + 0.026 * palier(0.2, 0.45, part)) * (1 - melanger(0.94, 0.1, enroule) * palier(0.3, 0.92, part)) * (1 - 0.35 * vrille)
      const tourne = angle + metres * melanger(2.6, 9, vrille) * (1 - 0.8 * gerbe) - temps * melanger(0.5, 16, vrille) * (1 - gerbe) + 0.5 * Math.sin(metres * 4 + onde + temps * 1.3)
      const griffe = libre ** 1.5 * 0.13 * crochet
      // En gerbe, chacune part de son côté et se recourbe. Tendues, elles ne s'ouvrent qu'au bout : derrière celui qu'elles ont percé.
      const eclot = gerbe * ouvre * melanger(0.62, 0.95, tendues) * palier(melanger(0.5, 0.72, tendues), 1.12, s) * (1 + 0.25 * Math.sin(s * 9 + onde + temps * 7))
      const ecart = faisceau * loin * (1 - 0.75 * enroule * palier(0.5, 0.68, part)) * (folle ? Math.sin(Math.PI * s) ** 0.7 * (1 + 0.3 * Math.sin(metres * 4 + onde)) * (1 - 0.6 * vrille) : 1) + griffe + eclot
      point.lerpVectors(ici.ici, apres.ici, ou - i)
      point.addScaledVector(ici.cote, Math.cos(tourne) * ecart).addScaledVector(ici.dessus, Math.sin(tourne) * ecart)
      // Autour de quelqu'un, chacune le ligote à sa hauteur, des genoux aux épaules.
      if (cible) point.addScaledVector(cible.debout, enroule * palier(0.4, 0.66, part) * LIGOTE * etage)
    })
    // L'encre y monte par vagues, de l'épaule vers le bout.
    const plein = Math.min(1, poussee * 3)
    this.fibres.poser(n, this.points, (s) => gros * plein * (0.88 + 0.2 * Math.sin(s * 11 + onde - temps * 5)) * melanger(0.3, 1, palier(0, 0.07, s)) * (1 - melanger(0.8, 0.5, enroule) * palier(0.3, 1, s * fin)) * (1 - palier(0.75, 1, s) * 0.8) + 0.0028 * plein)
  }
}

const vecteur = () => new THREE.Vector3()
const [SENS, COTE, DROIT, BUT, MAIN, VITE] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
const HAUT = new THREE.Vector3(0, 1, 0)
const PENCHE = new THREE.Quaternion()
