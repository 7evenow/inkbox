import { FormeVive } from '../../../src/affichage/forme-vive'
import type { Loge } from '../../../src/affichage/loge'

const COTES = 24
/** Sa durée, en secondes, et le rayon qu'il atteint, en mètres. */
const [DUREE, RAYON] = [0.35, 1.4]

/** Un anneau qui s'ouvre sous ses pieds quand il bondit. */
export class Anneau {
  private readonly forme: FormeVive
  private age = Infinity
  private readonly centre = { x: 0, y: 0, z: 0 }

  constructor(loge: Loge) {
    const triangles = Array.from({ length: COTES }, (_, n) => [2 * n, 2 * n + 1, (2 * n + 2) % (2 * COTES), 2 * n + 1, (2 * n + 3) % (2 * COTES), (2 * n + 2) % (2 * COTES)]).flat()
    this.forme = new FormeVive(loge, 2 * COTES, triangles, () => ({ matiere: 'corail', numero: 1 }))
  }

  partir({ x, y, z }: { x: number; y: number; z: number }): void {
    Object.assign(this.centre, { x, y, z })
    this.age = 0
  }

  avancer(dt: number): void {
    this.age += dt
    const part = this.age / DUREE
    if (part >= 1) return this.forme.montrer(0)
    const { x, y, z } = this.centre
    for (let n = 0; n < 2 * COTES; n++) {
      const angle = (Math.floor(n / 2) / COTES) * Math.PI * 2
      const loin = RAYON * part * (n % 2 ? 1 : 0.6 + 0.4 * part)
      this.forme.positions.set([x + Math.sin(angle) * loin, y + 0.03, z + Math.cos(angle) * loin], n * 3)
      this.forme.normales.set([0, 1, 0], n * 3)
    }
    this.forme.montrer(2 * COTES, true)
  }
}
