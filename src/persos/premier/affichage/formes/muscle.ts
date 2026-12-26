import * as THREE from 'three'
import { borner, enRadians, melanger, palier } from '../../../../commun/maths'

/** Les maillons d'un muscle, et la durée d'un pas de calcul, en secondes : le même mouvement à 30 comme à 144 images par seconde. */
export const MAILLONS = 26
const [PAS, PAS_MAX, PASSES] = [1 / 240, 12, 10]
const [PESANTEUR, FROTTE] = [9, 0.12]
/** Sa force à l'épaule et au bout, son amorti, et sa vivacité quand il se raidit vers ce qu'il vise. */
const SOUPLE = [4.5, 1.8] as const
const [AMORTI, TENDU] = [1.9, 120]

/** Ce que veut le muscle à cet instant. */
export interface Effort {
  /** Sa longueur depuis l'épaule, en mètres. */
  long: number
  /** Sa force pour reprendre sa forme, en radians par seconde. Il est plus souple au bout. */
  raide: number
  /** Combien le poids le tire, de 0 à 1. */
  poids: number
  /** De combien il se courbe en tout, en radians : d'abord sur sa longueur, vers le bas ; puis au bout, vers le haut, en crochet. */
  plie: number
  crochet: number
  /** De 0 à 1 : jusqu'où il s'est raidi vers ce qu'il vise. Le pli court devant, comme sur un bras de pieuvre. */
  front: number
  /** Raidi, il balaie : de combien il est tourné à côté de ce qu'il vise, à l'épaule puis au bout, en degrés. + à gauche. Le bout traîne. */
  tourne: number
  tourneBout: number
  /** Il balaie aussi de haut en bas : de combien il est levé au-dessus de ce qu'il vise, à l'épaule puis au bout, en degrés. 180 : dans son dos. */
  leve: number
  leveBout: number
  /** De 0 à 1 : son bout est accroché à ce qu'il vise. Le reste pend et tire comme une corde. */
  accroche: number
}

/**
 * Un muscle sans os, tenu par l'épaule. Chaque maillon a son poids et son élan, et cherche à prolonger celui d'avant :
 * ce que fait l'épaule descend donc en vague jusqu'au bout, qui claque et revient en dernier.
 */
export class Muscle {
  readonly points = Array.from({ length: MAILLONS }, () => new THREE.Vector3())
  private readonly avant = Array.from({ length: MAILLONS }, () => new THREE.Vector3())
  private readonly base = new THREE.Vector3()
  private readonly sens = new THREE.Vector3()
  private neuf = true
  private reste = 0
  private temps = 0

  constructor(private readonly decale: number) {}

  effacer(): void {
    this.neuf = true
  }

  /** `base` et `sens` : son épaule, et par où en sort le bras. */
  avancer(base: THREE.Vector3, sens: THREE.Vector3, effort: Effort, vise: THREE.Vector3 | null, sol: number, dt: number): void {
    if (this.neuf) this.poser(base, sens, effort.long)
    this.reste += dt
    const n = Math.min(PAS_MAX, Math.floor(this.reste / PAS))
    this.reste = Math.min(PAS, this.reste - n * PAS)
    DEPART.copy(this.base)
    SENS_AVANT.copy(this.sens)
    for (let i = 1; i <= n; i++) {
      this.base.lerpVectors(DEPART, base, i / n)
      this.sens.lerpVectors(SENS_AVANT, sens, i / n).normalize()
      this.pas(effort, vise, sol)
    }
    // Entre deux pas, il reste collé à l'épaule.
    if (n > 0) return
    ECART.subVectors(base, this.base)
    this.base.copy(base)
    this.points.forEach((point, i) => {
      const suit = 1 - i / (MAILLONS - 1)
      point.addScaledVector(ECART, suit)
      this.avant[i]!.addScaledVector(ECART, suit)
    })
  }

  private poser(base: THREE.Vector3, sens: THREE.Vector3, long: number): void {
    this.neuf = false
    this.reste = 0
    this.base.copy(base)
    this.sens.copy(sens)
    this.points.forEach((point, i) => {
      point.copy(base).addScaledVector(sens, (long * i) / (MAILLONS - 1))
      this.avant[i]!.copy(point)
    })
  }

  private pas({ long, raide, poids, plie, crochet, front, tourne, tourneBout, leve, leveBout, accroche }: Effort, vise: THREE.Vector3 | null, sol: number): void {
    const { points, avant, base, sens } = this
    const maillon = long / (MAILLONS - 1)
    this.temps += PAS
    // L'élan, le poids, et l'air qui freine.
    const air = Math.exp(-PAS * melanger(3.2, 1.2, borner(front + accroche, 0, 1)))
    ELAN.subVectors(base, points[0]!)
    for (let i = 1; i < MAILLONS; i++) {
      const [point, vieux] = [points[i]!, avant[i]!]
      ECART.subVectors(point, vieux).multiplyScalar(air)
      // Il s'amortit lui-même : chaque maillon retient celui qui le suit. Sans ça, il rebondirait sans fin.
      const vif = raide * melanger(SOUPLE[0], SOUPLE[1], i / (MAILLONS - 1))
      ECART.lerp(ELAN, Math.min(0.5, AMORTI * vif * PAS))
      ELAN.copy(ECART)
      vieux.copy(point)
      point.add(ECART)
      point.y -= PESANTEUR * poids * PAS * PAS
    }
    points[0]!.copy(base)
    // Il se plie dans le plan debout où part son bras : vers le bas, puis en crochet.
    AXE.set(sens.z, 0, -sens.x)
    if (AXE.lengthSq() < 1e-4) AXE.set(1, 0, 0)
    AXE.normalize()
    DIR.copy(sens)
    if (vise) TRAVERS.set(base.z - vise.z, 0, vise.x - base.x).normalize()
    for (let i = 1; i < MAILLONS; i++) {
      const s = i / (MAILLONS - 1)
      const point = points[i]!
      const precedent = points[i - 1]!
      if (i > 1) DIR.subVectors(precedent, points[i - 2]!).normalize()
      // Un pli passe lentement de l'épaule au bout : il n'est jamais tout à fait immobile.
      const vit = 0.5 * Math.sin(s * 7 - this.temps * 1.7 + this.decale) * s
      const courbe = (plie * 1.6 * palier(0, 0.25, s) * (1 - palier(0.35, 0.7, s)) - crochet * 2.2 * palier(0.4, 0.85, s) + vit) / (MAILLONS - 1)
      DIR.applyAxisAngle(AXE, courbe)
      const force = Math.min(0.5, (raide * melanger(SOUPLE[0], SOUPLE[1], s) * PAS) ** 2)
      point.lerp(BUT.copy(precedent).addScaledVector(DIR, maillon), force)
      if (!vise || front <= 0) continue
      // Raidi : l'épaule d'abord, puis de proche en proche. Au-delà du front, il traîne encore derrière.
      const tendu = palier(s - 0.12, s + 0.1, front * 1.12)
      if (tendu <= 0) continue
      const [angle, haut] = [enRadians(melanger(tourne, tourneBout, s)), enRadians(melanger(leve, leveBout, s))]
      ECART.subVectors(vise, base).multiplyScalar(s).applyAxisAngle(TRAVERS, haut).applyAxisAngle(HAUT, angle).add(base).sub(point).multiplyScalar(tendu * (1 - Math.exp(-TENDU * PAS)))
      point.add(ECART)
      // Il y va porté par le muscle, pas lancé : il ne garde qu'un peu de cette vitesse.
      avant[i]!.addScaledVector(ECART, 0.8)
    }
    const tenu = vise !== null && accroche > 0
    if (tenu) points[MAILLONS - 1]!.lerp(vise, accroche)
    // Les maillons gardent leur longueur.
    for (let passe = 0; passe < PASSES; passe++) {
      for (let i = 1; i < MAILLONS; i++) {
        const [a, b] = [points[i - 1]!, points[i]!]
        ECART.subVectors(b, a)
        const loin = ECART.length()
        if (loin < 1e-6) continue
        ECART.multiplyScalar((loin - maillon) / loin)
        const libreB = tenu && i === MAILLONS - 1 ? 1 - accroche : 1
        const partA = i === 1 ? 0 : 1 / (1 + libreB)
        a.addScaledVector(ECART, partA)
        b.addScaledVector(ECART, -(1 - partA) * libreB)
      }
    }
    if (!tenu) {
      for (let i = 1; i < MAILLONS; i++) {
        const [a, b] = [points[i - 1]!, points[i]!]
        ECART.subVectors(b, a).setLength(maillon)
        b.copy(a).add(ECART)
      }
    }
    for (let i = 1; i < MAILLONS; i++) {
      const point = points[i]!
      if (point.y >= sol + 0.04) continue
      point.y = sol + 0.04
      // Au sol, il glisse en frottant.
      avant[i]!.lerp(point, FROTTE)
      avant[i]!.y = point.y
    }
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
const vecteur = () => new THREE.Vector3()
const [ELAN, DEPART, SENS_AVANT, ECART, AXE, TRAVERS, DIR, BUT] = [vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur(), vecteur()]
