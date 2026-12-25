import * as THREE from 'three'
import { borner, palier } from '../../commun/maths'
import type { Perso } from '../perso'
import type { Rendu } from '../rendu'
import type { Vue } from '../vue'
import { Fibres } from './fibres'

interface Meche {
  readonly os: 'tete' | 'torse'
  /** D'où elle part, autour de l'os : à sa gauche, au-dessus, derrière. Puis vers où elle se dresse, dans le même ordre. Sa longueur et son épaisseur. En mètres. */
  readonly de: readonly [number, number, number]
  readonly vers: readonly [number, number, number]
  readonly long: number
  readonly gros: number
}
/** Une crinière couchée en arrière, et des pans dans son dos. Dressées droit sur sa tête, on dirait des oreilles. */
const MECHES: readonly Meche[] = [
  { os: 'tete', de: [0, 0.37, -0.02], vers: [0, 0.5, 1], long: 0.52, gros: 0.1 },
  { os: 'tete', de: [0.13, 0.33, 0], vers: [0.3, 0.35, 1], long: 0.46, gros: 0.09 },
  { os: 'tete', de: [-0.13, 0.33, 0], vers: [-0.3, 0.35, 1], long: 0.48, gros: 0.09 },
  { os: 'tete', de: [0.2, 0.22, 0.05], vers: [0.4, 0.05, 1], long: 0.4, gros: 0.08 },
  { os: 'tete', de: [-0.2, 0.22, 0.05], vers: [-0.4, 0.05, 1], long: 0.38, gros: 0.08 },
  { os: 'tete', de: [0.06, 0.26, 0.16], vers: [0.12, 0.15, 1], long: 0.58, gros: 0.1 },
  { os: 'tete', de: [-0.07, 0.15, 0.16], vers: [-0.12, -0.15, 1], long: 0.5, gros: 0.09 },
  { os: 'torse', de: [0.13, 0.12, 0.12], vers: [0.7, 0.4, 0.9], long: 0.8, gros: 0.075 },
  { os: 'torse', de: [-0.13, 0.12, 0.12], vers: [-0.7, 0.4, 0.9], long: 0.84, gros: 0.075 },
  { os: 'torse', de: [0.05, 0, 0.14], vers: [0.3, 0, 1], long: 0.95, gros: 0.07 },
  { os: 'torse', de: [-0.05, 0, 0.14], vers: [-0.3, 0, 1], long: 0.9, gros: 0.07 },
]
const ANNEAUX = 9
/** Chaque point rejoint sa place à cette vivacité, moindre vers le bout. Son élan les couche derrière lui : de tant par m/s. */
const [SUIT, TRAINE] = [34, 0.13]

/** Transformé, son encre se dresse et brûle sur lui, comme une crinière. */
export class Flammes {
  private readonly fibres: Fibres
  private readonly points = MECHES.map(() => Array.from({ length: ANNEAUX }, () => new THREE.Vector3()))
  private temps = 0
  private poussees = 0

  constructor(rendu: Rendu, private readonly perso: Perso) {
    this.fibres = new Fibres(rendu, MECHES.length, ANNEAUX, () => 'claire')
  }

  /** `force` : de 0 à 1, ce qui en a poussé. */
  avancer({ cap, vx, vy, vz }: Vue, force: number, dt: number): void {
    this.fibres.montrer(force > 0)
    if (force <= 0) return void (this.poussees = 0)
    this.temps += dt
    const [sin, cos] = [Math.sin(cap), Math.cos(cap)]
    MECHES.forEach(({ os, de, vers, long, gros }, m) => {
      const points = this.points[m]!
      const pas = (long * force) / (ANNEAUX - 1)
      this.perso.os(os).matrixWorld.decompose(OU, TOUR, TAILLE)
      points[0]!.copy(OU).add(tourner(de, sin, cos))
      const droit = tourner(vers, sin, cos).normalize()
      droit.x -= vx * TRAINE
      droit.y -= vy * TRAINE * 0.6
      droit.z -= vz * TRAINE
      for (let a = 1; a < ANNEAUX; a++) {
        const [avant, point, part] = [points[a - 1]!, points[a]!, a / (ANNEAUX - 1)]
        const onde = Math.sin(this.temps * 11 - a * 1.15 + m * 2.1) * (os === 'tete' ? 0.3 : 0.55) * part
        BUT.copy(droit).normalize()
        BUT.x += onde * cos
        BUT.y += 0.3 * part
        BUT.z -= onde * sin
        BUT.normalize().multiplyScalar(pas).add(avant)
        if (this.poussees === 0) point.copy(BUT)
        else point.lerp(BUT, 1 - Math.exp(-SUIT * (1.2 - part) * dt))
        // Elle s'étire un peu, jamais beaucoup.
        BUT.subVectors(point, avant)
        const loin = BUT.length() || 1
        point.copy(avant).addScaledVector(BUT, borner(loin, pas * 0.6, pas * 1.5) / loin)
      }
      this.fibres.poser(m, points, (part) => gros * force * (0.7 + 0.3 * palier(0, 0.25, part)) * (1 - part) ** 0.75)
    })
    this.poussees = 1
  }
}

/** Autour de lui : à sa gauche, au-dessus, derrière. */
function tourner([gauche, haut, derriere]: readonly [number, number, number], sin: number, cos: number): THREE.Vector3 {
  return DIRECTION.set(gauche * cos - derriere * sin, haut, -gauche * sin - derriere * cos)
}

const vecteur = () => new THREE.Vector3()
const [OU, TAILLE, BUT, DIRECTION] = [vecteur(), vecteur(), vecteur(), vecteur()]
const TOUR = new THREE.Quaternion()
