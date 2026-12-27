import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import { LUMINEUSES } from './etoiles'
import { palier } from '../../../commun/maths'
import ARC_EN_CIEL from './nuanceurs/arc-en-ciel.glsl?raw'
import COULEURS from './nuanceurs/trainee.frag.glsl?raw'
import SOMMETS from './nuanceurs/trainee.vert.glsl?raw'
import { SANS_TRAIT } from './volee'

/** Un ruban : la moitié de sa largeur, en mètres, et le temps qu'il reste en l'air derrière la main, en secondes. */
export interface Ruban {
  readonly large: number
  readonly reste: number
  /** Un arc-en-ciel, d'un bord à l'autre. */
  readonly irise?: true
}
export const FIN: Ruban = { large: 0.062, reste: 0.24 }
/** Il ne s'ouvre qu'après ce temps : il ne passe pas sur elle. En secondes. */
const NAIT = 0.05
/** Les couleurs de l'arc-en-ciel glissent le long du ruban, de tant de tours par seconde. */
const GLISSE = 1.4

/** Un ruban de lumière derrière une de ses mains : il dessine sa route et ses tours, comme un trait de feu d'artifice. */
export class Trainee {
  private readonly forme = new THREE.BufferGeometry()
  private readonly ou: Float32Array
  private readonly sens: Float32Array
  private readonly trait: Float32Array
  /** Les derniers endroits où elle est passée, le plus récent d'abord. `force` : 0, la main n'y laissait rien. */
  private readonly points: { ou: THREE.Vector3; age: number; force: number }[] = []
  private readonly large = { value: FIN.large }
  /** 0 : du feu. De 1 à 2 : un arc-en-ciel, et où en sont ses couleurs. */
  private readonly irise = { value: 0 }

  /** `nombre` : autant de points le long du ruban. */
  constructor(loge: Loge, private readonly nombre = 40) {
    this.ou = new Float32Array(nombre * 2 * 3)
    this.sens = new Float32Array(nombre * 2 * 3)
    this.trait = new Float32Array(nombre * 2 * 2)
    const triangles = Array.from({ length: nombre - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat()
    this.forme.setAttribute('position_', attributVif(this.ou, 3)).setAttribute('sens', attributVif(this.sens, 3)).setAttribute('trait', attributVif(this.trait, 2)).setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    const { ordre, ...lumineuse } = LUMINEUSES
    const uniformes = { uLarge: this.large, uIrise: this.irise }
    loge.ajouter({ aplats: materiau(SOMMETS, [ARC_EN_CIEL, COULEURS], uniformes, { side: THREE.DoubleSide, ...lumineuse }), encre: materiau(SOMMETS, SANS_TRAIT, uniformes), ordre })(this.forme)
  }

  oublier(): void {
    this.points.length = 0
    this.forme.setDrawRange(0, 0)
  }

  /** `force` : de 0 à 1, sa largeur ici. */
  avancer(main: THREE.Vector3, force: number, dt: number, { large, reste, irise }: Ruban = FIN): void {
    const { points, nombre } = this
    this.large.value = large
    this.irise.value = irise ? 1 + ((this.irise.value + GLISSE * dt) % 1) : 0
    for (const point of points) point.age += dt
    while (points.length > 0 && points.at(-1)!.age > reste) points.pop()
    // Le premier suit la main. Il ne se pose que tous les tant : aussi long à 60 images par seconde qu'à 250.
    if (points.length > 1 && points[1]!.age < reste / (nombre - 2)) points.shift()
    if (force > 0.02 || points.length > 0) points.unshift({ ou: main.clone(), age: 0, force })
    points.length = Math.min(points.length, nombre)
    if (points.every((point) => point.force <= 0.02)) points.length = 0
    this.dessiner(reste)
  }

  private dessiner(dure: number): void {
    const { points, ou, sens, trait, forme } = this
    points.forEach((point, i) => {
      const [avant, apres] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!]
      SENS.subVectors(avant.ou, apres.ou)
      // Fine au creux de la main, elle s'ouvre juste derrière, puis s'amincit jusqu'à disparaître.
      const reste = point.force * (1 - point.age / dure) * palier(0, NAIT, point.age)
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
