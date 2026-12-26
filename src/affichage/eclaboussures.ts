import * as THREE from 'three'
import { hasard, palier } from '../commun/maths'
import type { Loge } from './loge'
import { attributVif, materiau } from './materiau'
import COULEUR from './nuanceurs/eau.frag.glsl?raw'

/** Gouttes et ronds visibles en même temps, et le nombre de côtés d'un rond. */
const [GOUTTES, RONDS, COTES] = [220, 14, 20]
const PESANTEUR = 11
/** Une goutte s'étire avec sa vitesse, de cette part, et ne dépasse pas cette longueur, en mètres. */
const [ETIRE, LONGUE] = [0.035, 0.24]

/** Les côtés qui manquent à un rond, jamais les mêmes d'un rond à l'autre. */
const hachure = (n: number, i: number): boolean => (i * 7 + n * 5) % 9 > 2

const SOMMETS = 'in float clarte; out float vClarte; void main() { vClarte = clarte; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }'
/** Pas de contour à l'encre : sur une goutte, il ne resterait que du noir. */
const SANS_TRAIT = { colorWrite: false, depthWrite: false }

interface Goutte {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** Elle disparaît en retombant à cette hauteur. */
  sol: number
  /** À 0 : sa place est libre. */
  taille: number
}

interface Rond {
  x: number
  y: number
  z: number
  large: number
  age: number
  duree: number
}

/** L'eau que ses pas font jaillir d'un sol mouillé : des gouttes qui sautent et retombent, et un rond qui s'élargit. */
export class Eclaboussures {
  private readonly gouttes: Goutte[] = Array.from({ length: GOUTTES }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, sol: 0, taille: 0 }))
  private readonly ronds: Rond[] = Array.from({ length: RONDS }, () => ({ x: 0, y: 0, z: 0, large: 0, age: 1, duree: 0 }))
  private readonly tirage = hasard(37)
  private readonly positions = new Float32Array((GOUTTES * 6 + RONDS * COTES * 2) * 3)
  private readonly forme = new THREE.BufferGeometry()
  private readonly montrer: (forme: THREE.BufferGeometry | null) => void
  private goutte = 0
  private rond = 0
  private vide = true

  constructor(loge: Loge) {
    const triangles: number[] = []
    // Une goutte : deux pointes, et quatre côtés entre elles.
    for (let n = 0; n < GOUTTES; n++) {
      for (let i = 0; i < 4; i++) triangles.push(n * 6, n * 6 + 2 + i, n * 6 + 2 + ((i + 1) % 4), n * 6 + 1, n * 6 + 2 + ((i + 1) % 4), n * 6 + 2 + i)
    }
    for (let n = 0; n < RONDS; n++) {
      for (let i = 0; i < COTES; i++) {
        const [a, b] = [GOUTTES * 6 + (n * COTES + i) * 2, GOUTTES * 6 + (n * COTES + ((i + 1) % COTES)) * 2]
        // Un rond n'est jamais tout à fait fermé.
        if (hachure(n, i)) triangles.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
    const clartes = Float32Array.from({ length: this.positions.length / 3 }, (_, i) => (i >= GOUTTES * 6 ? 0 : i % 6 === 0 ? 1 : 0.7))
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('clarte', new THREE.BufferAttribute(clartes, 1))
    this.forme.setIndex(triangles)
    const options = { side: THREE.DoubleSide }
    this.montrer = loge.ajouter({ aplats: materiau(SOMMETS, COULEUR, {}, options), encre: materiau(SOMMETS, COULEUR, {}, { ...options, ...SANS_TRAIT }) })
  }

  /** L'eau jaillit d'ici, dans cette direction. `force` : 0,1 pour un pas, 0,25 pour une grosse chute. */
  jaillir(x: number, y: number, z: number, vx: number, vz: number, force: number): void {
    const nombre = 4 + Math.round(force * 40)
    for (let i = 0; i < nombre; i++) {
      const [angle, ecart] = [this.tirage() * Math.PI * 2, this.tirage() * (0.5 + force * 4)]
      Object.assign(this.gouttes[this.goutte]!, {
        x: x + Math.sin(angle) * 0.06,
        y: y + 0.02,
        z: z + Math.cos(angle) * 0.06,
        vx: vx * this.entre(0.5, 1) + Math.sin(angle) * ecart,
        vy: this.entre(0.8, 1.5) + force * this.entre(3, 10),
        vz: vz * this.entre(0.5, 1) + Math.cos(angle) * ecart,
        sol: y,
        taille: this.entre(0.011, 0.02) + force * 0.05,
      })
      this.goutte = (this.goutte + 1) % GOUTTES
    }
    this.vide = false
  }

  /** Un rond s'élargit dans l'eau, jusqu'à ce rayon en mètres. */
  onduler(x: number, y: number, z: number, large: number): void {
    Object.assign(this.ronds[this.rond]!, { x, y: y + 0.015, z, large, age: 0, duree: 0.28 + large * 0.22 })
    this.rond = (this.rond + 1) % RONDS
    this.vide = false
  }

  effacer(): void {
    for (const goutte of this.gouttes) goutte.taille = 0
    for (const rond of this.ronds) rond.duree = 0
  }

  avancer(dt: number): void {
    if (this.vide) return
    this.vide = true
    this.positions.fill(0)
    this.gouttes.forEach((goutte, n) => {
      if (goutte.taille === 0) return
      goutte.vy -= PESANTEUR * dt
      goutte.x += goutte.vx * dt
      goutte.y += goutte.vy * dt
      goutte.z += goutte.vz * dt
      if (goutte.y < goutte.sol) goutte.taille = 0
      else this.etirer(goutte, n * 18)
      this.vide = false
    })
    this.ronds.forEach((rond, n) => {
      if (rond.duree === 0) return
      rond.age += dt
      if (rond.age >= rond.duree) rond.duree = 0
      else this.elargir(rond, (GOUTTES * 6 + n * COTES * 2) * 3)
      this.vide = false
    })
    this.forme.attributes.position!.needsUpdate = true
    this.montrer(this.vide ? null : this.forme)
  }

  private etirer({ x, y, z, vx, vy, vz, taille }: Goutte, i: number): void {
    const vite = Math.hypot(vx, vy, vz) || 1
    const long = Math.min(LONGUE, taille + vite * ETIRE) / vite
    const plat = Math.hypot(vx, vz) || 1
    const [cx, cz] = [(vz / plat) * taille, (-vx / plat) * taille]
    const [hx, hy, hz] = [(-vx * vy * taille) / (plat * vite), (plat * taille) / vite, (-vz * vy * taille) / (plat * vite)]
    this.positions.set([x + vx * long * 0.35, y + vy * long * 0.35, z + vz * long * 0.35, x - vx * long * 0.65, y - vy * long * 0.65, z - vz * long * 0.65], i)
    this.positions.set([x + cx, y, z + cz, x + hx, y + hy, z + hz, x - cx, y, z - cz, x - hx, y - hy, z - hz], i + 6)
  }

  private elargir({ x, y, z, large, age, duree }: Rond, i: number): void {
    const part = age / duree
    const rayon = large * (1 - (1 - part) ** 2)
    const trait = 0.035 * palier(1, 0.2, part) * Math.min(1, large * 1.6)
    for (let k = 0; k < COTES; k++) {
      const [s, c] = [Math.sin((k / COTES) * 2 * Math.PI), Math.cos((k / COTES) * 2 * Math.PI)]
      this.positions.set([x + s * rayon, y, z + c * rayon, x + s * (rayon + trait), y, z + c * (rayon + trait)], i + k * 6)
    }
  }

  private entre(min: number, max: number): number {
    return min + (max - min) * this.tirage()
  }
}
