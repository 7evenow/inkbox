import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Bords, Encre } from '../../../simulation/boss/encre'
import ENCRE_DE_NAPPE from './nuanceurs/nappe-encre.frag.glsl?raw'
import TRAIT from './nuanceurs/flaque.glsl?raw'
import SOMMETS from './nuanceurs/flaque.vert.glsl?raw'
import LIQUIDE from './nuanceurs/liquide.glsl?raw'
import COULEURS from './nuanceurs/nappe.frag.glsl?raw'

/** L'encre qui couvre le toit autour du rond resté sec : la même que ses flaques, avec son bord de coup de pinceau du côté du sec. */

/** Les points du tour, et ce que le bord ondule, en mètres. Ses poils dépassent d'autant sur le sec. */
const [AU_TOUR, ONDULE, DEPASSE] = [320, 0.28, 0.12]
/** La largeur de son liseré, depuis le sec, en mètres. */
const LISERE = 1.6

export class EncreDuToit {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array((AU_TOUR + 4) * 3 * 3)
  private readonly uniformes = { uTemps: { value: 0 }, uImage: { value: 0 }, uMilieu: { value: new THREE.Vector3() }, uTrou: { value: new THREE.Vector4() } }
  private age = 0
  /** Ses directions, les quatre coins du toit compris : sans eux, ils resteraient secs. */
  private angles: number[] = []

  constructor(loge: Loge) {
    const tour = AU_TOUR + 4
    // Trois contours, du bord du toit au bord du sec.
    const bords = new Float32Array(tour * 3).map((_, i) => [0, 0.55, 1.08][i % 3]!)
    const triangles: number[] = []
    for (let n = 0; n < tour; n++) {
      const [i, j] = [n * 3, ((n + 1) % tour) * 3]
      triangles.push(i, i + 1, j, j, i + 1, j + 1, i + 1, i + 2, j + 1, j + 1, i + 2, j + 2)
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('bord', new THREE.BufferAttribute(bords, 1))
    this.forme.setIndex(triangles)
    this.forme.setDrawRange(0, 0)
    const options = { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }
    loge.ajouter({ aplats: materiau(SOMMETS, [LIQUIDE, TRAIT, COULEURS], this.uniformes, options), encre: materiau(SOMMETS, [ENCRE, LIQUIDE, TRAIT, ENCRE_DE_NAPPE], this.uniformes, options) })(this.forme)
  }

  avancer(encre: Encre | null, arene: Bords & { readonly dalle?: Pick<Bords, 'x' | 'z'> & { readonly trou?: Pick<Bords, 'x' | 'z'> } }, dt: number): void {
    const { y } = arene
    const {
      x: [x0, x1],
      z: [z0, z1],
    } = arene.dalle ?? arene
    const trou = arene.dalle?.trou
    if (trou) this.uniformes.uTrou.value.set(trou.x[0], trou.z[0], trou.x[1], trou.z[1])
    if (!encre) return void this.forme.setDrawRange(0, 0)
    this.age += dt
    const { uTemps, uImage, uMilieu } = this.uniformes
    uTemps.value = this.age
    uImage.value = Math.floor(this.age * 12)
    const { x: mx, z: mz } = encre.centre
    uMilieu.value.set(mx, y, mz)
    if (!this.angles.length) {
      const coins = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => (Math.atan2(x! - mx, z! - mz) + 2 * Math.PI) % (2 * Math.PI))
      this.angles = [...Array.from({ length: AU_TOUR }, (_, i) => (i / AU_TOUR) * 2 * Math.PI), ...coins].sort((a, b) => a - b)
    }
    for (const [s, angle] of this.angles.entries()) {
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)]
      // Jusqu'au bord du toit, dans cette direction.
      const loin = Math.min(dx > 0 ? (x1 - mx) / dx : dx < 0 ? (x0 - mx) / dx : Infinity, dz > 0 ? (z1 - mz) / dz : dz < 0 ? (z0 - mz) / dz : Infinity)
      // Il ondule, et respire lentement.
      const vague = ONDULE * (Math.sin(angle * 17 + this.age * 0.9) + 0.6 * Math.sin(angle * 41 - this.age * 1.3)) * 0.6
      const bord = Math.min(loin, Math.max(0.3, encre.rayon - DEPASSE - vague))
      const liseré = Math.min(loin, bord + LISERE)
      this.positions.set([mx + dx * loin, y + 0.02, mz + dz * loin, mx + dx * liseré, y + 0.021, mz + dz * liseré, mx + dx * bord, y + 0.022, mz + dz * bord], s * 9)
    }
    this.forme.getAttribute('position').needsUpdate = true
    this.forme.setDrawRange(0, Infinity)
  }
}
