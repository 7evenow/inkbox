/**
 * Joue des prises (`format.ts`) : la caméra suit ce que chacune vise, glisse de l'une à la suivante par une courbe, et coupe là
 * où l'une ouvre un plan. Pendant qu'on attend un appui, tout se fige mais elle continue de tourner autour.
 */

import * as THREE from 'three'
import type { Cadre } from '../duel/duel'
import type { Allure, AncreDePrise, Prise } from './format'

/** La part du chemin parcourue d'une prise à la suivante, quand on ne la laisse pas à la courbe. */
const ALLURES: Readonly<Record<Allure, (u: number) => number>> = {
  droite: (u) => u,
  douce: (u) => u * u * (3 - 2 * u),
  fouettee: (u) => (u < 0.5 ? 16 * u ** 5 : 1 - 16 * (1 - u) ** 5),
}

/** De combien elle tourne encore, par seconde d'attente, et jusqu'où, en radians. */
const [TOURNE, AU_PLUS] = [0.42, 0.9]

export class Camera {
  private elan = 0
  private readonly cadre: Cadre = { oeil: new THREE.Vector3(), vise: new THREE.Vector3(), champ: 50, roulis: 0 }
  private readonly points = Array.from({ length: 4 }, () => [new THREE.Vector3(), new THREE.Vector3()] as const)
  private readonly autre = new THREE.Vector3()

  /** Les prises, et la dalle sous laquelle l'objectif ne descend pas. */
  constructor(
    public cles: readonly Prise[],
    private readonly dalle: number,
  ) {}

  revenir(): void {
    this.elan = 0
  }

  /** `ancre` : où est chacun à un instant. */
  cadrer(t: number, dt: number, attend: boolean, ancre: (nom: AncreDePrise, t: number, sortie: THREE.Vector3) => THREE.Vector3): Cadre {
    // Le plan en cours : de la dernière coupe passée jusqu'à la suivante.
    let [premiere, derniere] = [0, this.cles.length - 1]
    for (let k = 1; k < this.cles.length; k++) {
      if (!this.cles[k]!.coupe) continue
      // La scène avance par petits pas : à un cheveu de la coupe, on y est.
      if (this.cles[k]!.t <= t + 1e-5) premiere = k
      else {
        derniere = k - 1
        break
      }
    }
    let i = premiere
    while (i < derniere - 1 && t >= this.cles[i + 1]!.t) i++
    const voisines = [Math.max(premiere, i - 1), i, Math.min(derniere, i + 1), Math.min(derniere, i + 2)].map((n) => this.cles[n]!)
    // Les quatre clés d'alentour, chacune là où son ancre est en ce moment.
    voisines.forEach((cle, n) => {
      for (const [rang, [nom, a, h, b]] of [cle.oeil, cle.vise].entries()) {
        const sortie = this.points[n]![rang]!
        ancre(nom, t, sortie)
        sortie.x += a
        sortie.y += h
        sortie.z += b
      }
      if (cle.aussi) {
        ancre(cle.aussi[0], t, this.autre)
        this.autre.y += 0.9
        this.points[n]![1].lerp(this.autre, cle.aussi[1])
      }
    })
    const [avant, de, a, apres] = voisines as [Prise, Prise, Prise, Prise]
    const duree = a.t - de.t
    const u = duree > 0 ? Math.min(1, Math.max(0, (t - de.t) / duree)) : 0
    const part = a.allure && ALLURES[a.allure](u)
    const [u2, u3] = [u * u, u * u * u]
    const poids = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * duree, 3 * u2 - 2 * u3, (u3 - u2) * duree] as const
    const courbe = (v0: number, v1: number, v2: number, v3: number): number => {
      if (part !== undefined) return v1 + (v2 - v1) * part
      const [m, n] = [a.t > avant.t ? (v2 - v0) / (a.t - avant.t) : 0, apres.t > de.t ? (v3 - v1) / (apres.t - de.t) : 0]
      return poids[0] * v1 + poids[1] * (i === premiere ? 0 : m) + poids[2] * v2 + poids[3] * (i + 2 > derniere ? 0 : n)
    }
    for (const [rang, sortie] of [this.cadre.oeil, this.cadre.vise].entries()) {
      for (const axe of ['x', 'y', 'z'] as const) sortie[axe] = courbe(this.points[0]![rang]![axe], this.points[1]![rang]![axe], this.points[2]![rang]![axe], this.points[3]![rang]![axe])
    }
    this.cadre.champ = courbe(avant.champ, de.champ, a.champ, apres.champ)
    this.cadre.roulis = courbe(avant.roulis ?? 0, de.roulis ?? 0, a.roulis ?? 0, apres.roulis ?? 0)

    this.elan = attend ? Math.min(AU_PLUS, this.elan + dt * TOURNE) : this.elan * Math.exp(-dt * 7)
    if (this.elan > 1e-3) this.cadre.oeil.sub(this.cadre.vise).applyAxisAngle(HAUT, this.elan).add(this.cadre.vise)
    this.cadre.oeil.y = Math.max(this.dalle + 0.18, this.cadre.oeil.y)
    return this.cadre
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
