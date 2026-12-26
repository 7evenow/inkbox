import * as THREE from 'three'
import { attributVif, materiau } from '../../../../affichage/materiau'
import ENCRE from '../../../../affichage/nuanceurs/encre.glsl?raw'
import type { Rendu } from '../../../../affichage/rendu'
import ENCRE_DE_LAME from '../nuanceurs/lame-encre.frag.glsl?raw'
import COULEURS from '../nuanceurs/lame.frag.glsl?raw'
import SOMMETS from '../nuanceurs/lame.vert.glsl?raw'

/** En travers, du dos vers le fil : la place, et la part d'épaisseur. Puis le fil, clair, sur cette part de la largeur. */
const BOMBE = [[0, 0], [0.14, 0.7], [0.4, 1], [0.74, 0.7], [1, 0.32]] as const
const FIL = 0.2
/** Points d'une tranche : le corps et le fil, sur chaque face. */
const FACE = BOMBE.length + 2
const PAR_TRANCHE = FACE * 2

/** Une tranche d'une de ces lames : son dos, son fil, et de quoi elle est épaisse de chaque côté. */
export interface Tranche {
  readonly dos: THREE.Vector3
  readonly fil: THREE.Vector3
  readonly travers: THREE.Vector3
}

/** Des lames qui ne sont pas à son bras, faites de la même encre et du même fil clair. */
export class Tranchants {
  private readonly forme = new THREE.BufferGeometry()
  private readonly positions: Float32Array
  private readonly uniformes = { uEclat: { value: 2 }, uCoule: { value: 0 }, uCharge: { value: 0 } }
  private readonly tranche: Tranche = { dos: new THREE.Vector3(), fil: new THREE.Vector3(), travers: new THREE.Vector3() }

  /** `tranches` : combien chacune en a, d'un bout à l'autre. */
  constructor(rendu: Rendu, nombre: number, private readonly tranches: number) {
    const sommets = nombre * tranches * PAR_TRANCHE
    this.positions = new Float32Array(sommets * 3)
    const plats = new Float32Array(sommets * 3)
    const triangles: number[] = []
    for (let i = 0; i < sommets; i++) {
      const [t, k] = [Math.floor(i / PAR_TRANCHE) % tranches, i % FACE]
      const fil = k >= BOMBE.length
      plats.set([t / (tranches - 1), fil ? k - BOMBE.length : BOMBE[k]![0], fil ? 1 : 0], i * 3)
      if (t === tranches - 1 || k === FACE - 1 || k === BOMBE.length - 1) continue
      const b = i + PAR_TRANCHE
      triangles.push(...(i % PAR_TRANCHE < FACE ? [i, b, i + 1, i + 1, b, b + 1] : [i, i + 1, b, i + 1, b + 1, b]))
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('normal', attributVif(new Float32Array(sommets * 3), 3))
    this.forme.setAttribute('plat', new THREE.BufferAttribute(plats, 3))
    this.forme.setIndex(triangles)
    this.effacer()
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({ aplats: materiau(SOMMETS, COULEURS, this.uniformes, options), encre: materiau(SOMMETS, [ENCRE, ENCRE_DE_LAME], {}, options), ombre: true })(this.forme)
  }

  /** `part` : d'un bout de la lame à l'autre, de 0 à 1. */
  poser(lame: number, trancher: (part: number, tranche: Tranche) => void): void {
    const { positions, tranches, tranche, tranche: { dos, fil, travers } } = this
    let i = lame * tranches * PAR_TRANCHE * 3
    for (let t = 0; t < tranches; t++) {
      trancher(t / (tranches - 1), tranche)
      for (let k = 0; k < PAR_TRANCHE; k++) {
        const [ici, cote] = [k % FACE, k < FACE ? 1 : -1]
        const bord = ici - BOMBE.length
        const u = bord < 0 ? BOMBE[ici]![0] * (1 - FIL) : bord === 0 ? 1 - FIL : 1
        const e = cote * (bord < 0 ? BOMBE[ici]![1] : bord === 0 ? BOMBE.at(-1)![1] : 0)
        positions[i++] = dos.x + (fil.x - dos.x) * u + travers.x * e
        positions[i++] = dos.y + (fil.y - dos.y) * u + travers.y * e
        positions[i++] = dos.z + (fil.z - dos.z) * u + travers.z * e
      }
    }
  }

  /** À appeler une fois toutes les lames posées. `charge` : de 0 à 1, l'encre qui monte le long du fil. `eclat` : où y passe la lumière. */
  montrer(charge: number, eclat: number, dt: number): void {
    this.uniformes.uCharge.value = charge
    this.uniformes.uEclat.value = eclat
    this.uniformes.uCoule.value += dt
    this.forme.getAttribute('position').needsUpdate = true
    this.forme.computeVertexNormals()
    this.forme.setDrawRange(0, Infinity)
  }

  effacer(): void {
    this.forme.setDrawRange(0, 0)
  }

  /** Celle-là n'est pas là : elle n'a ni longueur ni épaisseur. */
  cacher(lame: number): void {
    const debut = lame * this.tranches * PAR_TRANCHE * 3
    this.positions.fill(0, debut, debut + this.tranches * PAR_TRANCHE * 3)
  }
}
