import * as THREE from 'three'
import type { Matiere } from '../../ville/elements'
import { FormeVive } from '../forme-vive'
import type { Loge } from '../loge'

/** Autant de tranches, et de points autour de chacune. */
const [TRANCHES, TOUR] = [44, 8]
/** Son profil, de côté et en épaisseur : une bande aux bords ronds. */
const PROFIL = [[-0.5, -0.3], [-0.5, 0.3], [-0.34, 0.5], [0.34, 0.5], [0.5, 0.3], [0.5, -0.3], [0.34, -0.5], [-0.34, -0.5]] as const

const TRIANGLES = Array.from({ length: TRANCHES - 1 }, (_, j) =>
  Array.from({ length: TOUR }, (_, i) => {
    const [a, b, c, d] = [j * TOUR + i, j * TOUR + ((i + 1) % TOUR), (j + 1) * TOUR + ((i + 1) % TOUR), (j + 1) * TOUR + i]
    return [a, c, b, a, d, c]
  }).flat(),
).flat()

const [LONG, COTE, HAUT, DEHORS] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

/** La bandoulière d'un sac. Elle change de forme sans arrêt : sur un corps, dans une main, ou par terre. */
export class Sangle {
  /** Là où elle passe, à cette image. */
  readonly points = Array.from({ length: TRANCHES }, () => new THREE.Vector3())
  private readonly forme: FormeVive

  constructor(loge: Loge, matiere: Matiere, numero: number, private readonly large: number, private readonly epais: number) {
    this.forme = new FormeVive(loge, TRANCHES * TOUR, TRIANGLES, () => ({ matiere, numero }))
  }

  cacher(): void {
    this.forme.montrer(0)
  }

  /** Une courbe douce par ces points, en tranches régulières. */
  static courber(par: readonly THREE.Vector3[], sortie: readonly THREE.Vector3[]): void {
    const longs = par.map((p, n) => (n ? p.distanceTo(par[n - 1]!) : 0))
    const total = longs.reduce((a, b) => a + b, 0) || 1
    let [n, fait] = [1, 0]
    sortie.forEach((la, i) => {
      const but = (total * i) / (sortie.length - 1)
      while (n < par.length - 1 && fait + longs[n]! < but) fait += longs[n++]!
      const t = longs[n]! > 0 ? Math.min(1, (but - fait) / longs[n]!) : 0
      const [a, b, c, d] = [par[Math.max(0, n - 2)]!, par[n - 1]!, par[n]!, par[Math.min(par.length - 1, n + 1)]!]
      for (const k of ['x', 'y', 'z'] as const) {
        la[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)
      }
    })
  }

  /** `autour` : elle est à plat contre ce qui est là, et tourne son dessus de l'autre côté. */
  dessiner(autour: THREE.Vector3): void {
    const { points, forme: { positions, normales } } = this
    points.forEach((p, j) => {
      LONG.copy(points[Math.min(TRANCHES - 1, j + 1)]!).sub(points[Math.max(0, j - 1)]!).normalize()
      DEHORS.copy(p).sub(autour)
      if (COTE.crossVectors(DEHORS, LONG).lengthSq() < 1e-6) COTE.set(LONG.z, 0, -LONG.x)
      COTE.normalize()
      HAUT.crossVectors(LONG, COTE)
      PROFIL.forEach(([u, v], i) => {
        const k = (j * TOUR + i) * 3
        const [a, b] = [u * this.large, v * this.epais]
        positions[k] = p.x + COTE.x * a + HAUT.x * b
        positions[k + 1] = p.y + COTE.y * a + HAUT.y * b
        positions[k + 2] = p.z + COTE.z * a + HAUT.z * b
        const [c, d] = [u * 0.7, v * 1.6]
        const long = Math.hypot(c, d)
        normales[k] = (COTE.x * c + HAUT.x * d) / long
        normales[k + 1] = (COTE.y * c + HAUT.y * d) / long
        normales[k + 2] = (COTE.z * c + HAUT.z * d) / long
      })
    })
    this.forme.montrer(TRIANGLES.length / 3, true)
  }
}
