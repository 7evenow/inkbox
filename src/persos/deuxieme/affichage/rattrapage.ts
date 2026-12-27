import { borner } from '../../../commun/maths'
import type { VueDuDeuxieme } from './vue'

/** Elle est partie : l'image reste ce temps-là sur la place vide et ses étincelles, puis refait toute sa route en ce temps-ci. En secondes. */
const [RESTE, REFAIT] = [0.2, 0.44]

interface Point {
  readonly x: number
  readonly y: number
  readonly z: number
  /** Depuis son départ, en mètres. */
  readonly loin: number
}

/** Elle s'est éclipsée, et la caméra la rattrape. Elle passe par où elle est passée : elle ne traverse aucun mur. */
export class Rattrapage {
  private readonly route: Point[] = []
  private temps = 0
  private filait = false
  private avant: Point = { x: 0, y: 0, z: 0, loin: 0 }

  /** La caméra ne l'a pas encore rejointe. */
  get enCours(): boolean {
    return this.route.length > 0
  }

  oublier(): void {
    this.route.length = 0
    this.filait = false
  }

  /** À chaque image : ce que la caméra suit à sa place, ou elle-même une fois rejointe. */
  suivre(vue: VueDuDeuxieme, dt: number): VueDuDeuxieme {
    const file = vue.eclipse?.phase === 'file'
    if (file && !this.filait) {
      this.route.splice(0, Infinity, this.avant)
      this.temps = 0
    }
    this.filait = file
    if (!this.enCours) {
      this.avant = { x: vue.x, y: vue.y, z: vue.z, loin: 0 }
      return vue
    }
    const dernier = this.route.at(-1)!
    this.route.push({ x: vue.x, y: vue.y, z: vue.z, loin: dernier.loin + Math.hypot(vue.x - dernier.x, vue.y - dernier.y, vue.z - dernier.z) })
    this.temps += dt
    const part = borner((this.temps - RESTE) / REFAIT, 0, 1)
    if (part >= 1) {
      this.oublier()
      return vue
    }
    const { avant } = this
    const la = this.trouver(this.route.at(-1)!.loin * part * part * (3 - 2 * part))
    this.avant = la
    const [vx, vy, vz] = dt > 0 ? [(la.x - avant.x) / dt, (la.y - avant.y) / dt, (la.z - avant.z) / dt] : [0, 0, 0]
    const image: VueDuDeuxieme = Object.create(Object.getPrototypeOf(vue))
    return Object.assign(image, vue, { x: la.x, y: la.y, z: la.z, vx, vy, vz, vitesse: Math.hypot(vx, vz) })
  }

  /** Le point de sa route à cette distance du départ. */
  private trouver(loin: number): Point {
    const n = Math.max(1, this.route.findIndex((point) => point.loin >= loin))
    const [a, b] = [this.route[n - 1]!, this.route[n]!]
    const part = b.loin > a.loin ? borner((loin - a.loin) / (b.loin - a.loin), 0, 1) : 1
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part, z: a.z + (b.z - a.z) * part, loin }
  }
}
