import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import EFFET from '../../../affichage/nuanceurs/effet.glsl?raw'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import { TEINTES } from '../teintes'
import FILE from './nuanceurs/file.glsl?raw'
import ENCRE_DU_FILE from './nuanceurs/file-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/file.frag.glsl?raw'
import SOMMETS from './nuanceurs/file.vert.glsl?raw'

/** Ce qu'il laisse s'efface en ce temps-là, en secondes. */
const RESTE = 0.15
/** Entre deux images, sa courbe est coupée en autant de bouts : un coup de pied tourne beaucoup d'une image à l'autre. */
const BOUTS = 6
/** Elle avance aussi pendant le coup : sa traînée ne va jamais plus loin derrière lui, en mètres. */
const LONG = 1.1
const TRANCHES = 120
/** Ses couleurs : sa manche ou son pantalon, son ombre, l'orange du poignet et de la semelle. */
const TONS = ['Charbon', 'CharbonOmbre', 'Orange'] as const

/** Trop vite pour l'oeil : là où est passé son poing, ou son pied, il ne reste que ses couleurs étirées. */
export class MembreQuiFile {
  private readonly forme = new THREE.BufferGeometry()
  private readonly ou = new Float32Array(TRANCHES * 2 * 3)
  private readonly sens = new Float32Array(TRANCHES * 2 * 3)
  private readonly trait = new Float32Array(TRANCHES * 2 * 4)
  private readonly uGraine = { value: 0 }
  /** Là où il est passé, le plus récent d'abord. */
  private readonly points: { ou: THREE.Vector3; age: number; large: number }[] = []

  constructor(loge: Loge) {
    const { forme } = this
    forme.setAttribute('position_', attributVif(this.ou, 3)).setAttribute('sens', attributVif(this.sens, 3)).setAttribute('trait', attributVif(this.trait, 4))
    forme.setIndex(Array.from({ length: TRANCHES - 1 }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2]).flat()).setDrawRange(0, 0)
    const uTons = { value: TONS.map((nom) => new THREE.Vector3(...TEINTES[nom]!.clair).divideScalar(255)) }
    const [uniformes, faces] = [{ uGraine: this.uGraine, uTons }, { side: THREE.DoubleSide }]
    loge.ajouter({ aplats: materiau(SOMMETS, [FILE, COULEURS], uniformes, faces), encre: materiau(SOMMETS, [FILE, ENCRE, EFFET, ENCRE_DU_FILE], uniformes, faces) })(forme)
  }

  oublier(): void {
    this.points.length = 0
    this.forme.setDrawRange(0, 0)
  }

  /** `bout` : où il est, ou null s'il ne file plus. `large` : sa demi-largeur, en mètres. */
  avancer(bout: THREE.Vector3 | null, large: number, dt: number): void {
    const { points } = this
    if (!bout && points.length === 0) return
    if (points.length === 0) this.uGraine.value = (this.uGraine.value + 0.618) % 1
    for (const point of points) point.age += dt
    while (points.length > 0 && points.at(-1)!.age >= RESTE) points.pop()
    if (bout) points.unshift({ ou: bout.clone(), age: 0, large })
    points.length = Math.min(points.length, Math.floor((TRANCHES - 1) / BOUTS))
    this.dessiner()
  }

  private dessiner(): void {
    const { points, forme, ou, sens, trait } = this
    let k = 0
    let loin = 0
    AVANT.copy(points[0]?.ou ?? AVANT)
    for (let i = 0; i + 1 < points.length; i++) {
      const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!]
      for (let j = 0; j < BOUTS + (i + 2 === points.length ? 1 : 0); j++) {
        const t = j / BOUTS
        courber(a.ou, b.ou, c.ou, d.ou, t, ICI)
        courber(a.ou, b.ou, c.ou, d.ou, t + 0.02, APRES)
        loin += ICI.distanceTo(AVANT)
        AVANT.copy(ICI)
        const [age, large] = [(b.age + (c.age - b.age) * t) / RESTE, b.large + (c.large - b.large) * t]
        // Une comète : large là où il est, en pointe là d'où il vient.
        const le = Math.min(1, Math.max((i + t) / (points.length - 1), loin / LONG))
        for (const cote of [-1, 1]) {
          ICI.toArray(ou, k * 3)
          sens.set([ICI.x - APRES.x, ICI.y - APRES.y, ICI.z - APRES.z], k * 3)
          trait.set([cote, Math.max(age, le), loin, large * (1 - le) ** 0.55], k * 4)
          k++
        }
      }
    }
    forme.setDrawRange(0, Math.max(0, k / 2 - 1) * 6)
    if (k > 2) for (const nom of ['position_', 'sens', 'trait']) forme.attributes[nom]!.needsUpdate = true
  }
}

/** Une courbe qui passe par chacun de ces points (Catmull-Rom). */
function courber(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, t: number, ou: THREE.Vector3): void {
  const un = (p: number, q: number, r: number, s: number): number => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3)
  ou.set(un(a.x, b.x, c.x, d.x), un(a.y, b.y, c.y, d.y), un(a.z, b.z, c.z, d.z))
}

const [ICI, APRES, AVANT] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
