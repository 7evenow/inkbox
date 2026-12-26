import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import { LUMINEUSES } from './etoiles'
import { palier } from '../../../commun/maths'
import COULEURS from './nuanceurs/trainee.frag.glsl?raw'
import SOMMETS from './nuanceurs/trainee.vert.glsl?raw'
import { SANS_TRAIT } from './volee'

/** Autant de points le long d'un ruban, et le temps qu'il reste en l'air derrière la main, en secondes. */
const [POINTS, RESTE] = [22, 0.24]
/** Il ne s'ouvre qu'après ce temps : il ne passe pas sur elle. En secondes. */
const NAIT = 0.05

/** Un ruban de lumière derrière une de ses mains : il dessine sa route et ses tours, comme un trait de feu d'artifice. */
export class Trainee {
  private readonly forme = new THREE.BufferGeometry()
  private readonly ou = new Float32Array(POINTS * 2 * 3)
  private readonly sens = new Float32Array(POINTS * 2 * 3)
  private readonly trait = new Float32Array(POINTS * 2 * 2)
  /** Les derniers endroits où elle est passée, le plus récent d'abord. `force` : 0, la main n'y laissait rien. */
  private readonly points: { ou: THREE.Vector3; age: number; force: number }[] = []

  constructor(loge: Loge) {
    const triangles = Array.from({ length: POINTS - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat()
    this.forme.setAttribute('position_', attributVif(this.ou, 3)).setAttribute('sens', attributVif(this.sens, 3)).setAttribute('trait', attributVif(this.trait, 2)).setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    const { ordre, ...lumineuse } = LUMINEUSES
    loge.ajouter({ aplats: materiau(SOMMETS, COULEURS, {}, { side: THREE.DoubleSide, ...lumineuse }), encre: materiau(SOMMETS, SANS_TRAIT), ordre })(this.forme)
  }

  oublier(): void {
    this.points.length = 0
    this.forme.setDrawRange(0, 0)
  }

  /** `force` : de 0 à 1, sa largeur ici. */
  avancer(main: THREE.Vector3, force: number, dt: number): void {
    const { points } = this
    for (const point of points) point.age += dt
    while (points.length > 0 && points.at(-1)!.age > RESTE) points.pop()
    if (force > 0.02 || points.length > 0) points.unshift({ ou: main.clone(), age: 0, force })
    points.length = Math.min(points.length, POINTS)
    if (points.every((point) => point.force <= 0.02)) points.length = 0
    this.dessiner()
  }

  private dessiner(): void {
    const { points, ou, sens, trait, forme } = this
    points.forEach((point, i) => {
      const [avant, apres] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!]
      SENS.subVectors(avant.ou, apres.ou)
      // Fine au creux de la main, elle s'ouvre juste derrière, puis s'amincit jusqu'à disparaître.
      const reste = point.force * (1 - point.age / RESTE) * palier(0, NAIT, point.age)
      for (const cote of [0, 1]) {
        const k = 2 * i + cote
        point.ou.toArray(ou, k * 3)
        SENS.toArray(sens, k * 3)
        trait[k * 2] = cote * 2 - 1
        trait[k * 2 + 1] = reste
      }
    })
    forme.setDrawRange(0, Math.max(0, points.length - 1) * 6)
    if (points.length > 1) for (const nom of ['position_', 'sens', 'trait']) forme.attributes[nom]!.needsUpdate = true
  }
}

const SENS = new THREE.Vector3()
