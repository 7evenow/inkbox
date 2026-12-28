import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Encre } from '../../../simulation/boss/encre'
import ENCRE_DE_NAPPE from './nuanceurs/nappe-encre.frag.glsl?raw'
import TRAIT from './nuanceurs/flaque.glsl?raw'
import SOMMETS from './nuanceurs/flaque.vert.glsl?raw'
import LIQUIDE from './nuanceurs/liquide.glsl?raw'
import COULEURS from './nuanceurs/nappe.frag.glsl?raw'

/** L'encre qui gagne le toit par les bords : la même que ses flaques, avec son bord de coup de pinceau du côté du sec. */

/** Les points d'un côté, et ce que le bord ondule, en mètres. Ses poils dépassent d'autant sur le sec. */
const [PAR_COTE, ONDULE, DEPASSE] = [96, 0.28, 0.12]
/** En dessous de ça, rien n'a encore paru, en mètres. */
const RIEN_AVANT = 0.15
/** La largeur de son liseré, depuis le sec, en mètres. */
const LISERE = 1.6

export class EncreDuToit {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(PAR_COTE * 4 * 3 * 3)
  private readonly uniformes = { uTemps: { value: 0 }, uImage: { value: 0 }, uMilieu: { value: new THREE.Vector3() } }
  private age = 0

  constructor(loge: Loge) {
    const tour = PAR_COTE * 4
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

  avancer(encre: Encre | null, { x: [x0, x1], z: [z0, z1], y }: { readonly x: readonly [number, number]; readonly z: readonly [number, number]; readonly y: number }, dt: number): void {
    if (!encre || encre.marge < RIEN_AVANT) return void this.forme.setDrawRange(0, 0)
    this.age += dt
    const { uTemps, uImage, uMilieu } = this.uniformes
    uTemps.value = this.age
    uImage.value = Math.floor(this.age * 12)
    uMilieu.value.set((x0 + x1) / 2, y, (z0 + z1) / 2)
    const sec = encre.sec
    const coins = (x: readonly [number, number], z: readonly [number, number]) => [[x[0], z[0]], [x[1], z[0]], [x[1], z[1]], [x[0], z[1]]] as const
    const dehors = coins([x0, x1], [z0, z1])
    const dedans = coins(sec.x, sec.z)
    const [mx, mz] = [(x0 + x1) / 2, (z0 + z1) / 2]
    for (let cote = 0; cote < 4; cote++) {
      for (let n = 0; n < PAR_COTE; n++) {
        const part = n / PAR_COTE
        const entre = (c: readonly (readonly [number, number])[]) => [c[cote]![0] + (c[(cote + 1) % 4]![0] - c[cote]![0]) * part, c[cote]![1] + (c[(cote + 1) % 4]![1] - c[cote]![1]) * part] as const
        const [ax, az] = entre(dehors)
        const [bx, bz] = entre(dedans)
        // Il ondule, et respire lentement.
        const s = cote * PAR_COTE + n
        const vague = ONDULE * (Math.sin(s * 0.33 + this.age * 0.9) + 0.6 * Math.sin(s * 0.79 - this.age * 1.3)) * 0.6
        const vers = Math.hypot(mx - bx, mz - bz) || 1
        const avance = DEPASSE + vague
        const [cx, cz] = [bx + ((mx - bx) / vers) * avance, bz + ((mz - bz) / vers) * avance]
        const large = Math.hypot(ax - cx, az - cz) || 1
        const milieu = Math.min(1, LISERE / large)
        this.positions.set([ax, y + 0.02, az, cx + (ax - cx) * milieu, y + 0.021, cz + (az - cz) * milieu, cx, y + 0.022, cz], s * 9)
      }
    }
    this.forme.getAttribute('position').needsUpdate = true
    this.forme.setDrawRange(0, Infinity)
  }
}
