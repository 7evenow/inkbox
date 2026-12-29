/**
 * La caméra du final : une seule prise, comme les scènes à touches de Spider-Man. Chaque clé dit d'où l'on regarde et quoi, à partir
 * de quelqu'un ou d'une voiture : la caméra le suit donc, et passe d'une clé à la suivante par une courbe, sans jamais couper.
 * Pendant qu'on attend un appui, tout se fige mais elle continue de tourner autour ; à l'appui, elle revient d'un fouetté.
 */

import * as THREE from 'three'
import type { Cadre } from '../duel/duel'
import { ARENE } from './partition'

export type Ancre = 'elle' | 'lui' | 'v1' | 'v2' | 'v3' | 'encre'
/** Un point à partir d'une ancre : vers l'est, en hauteur, vers le sud, en mètres. */
type Point = readonly [Ancre, a: number, h: number, b: number]

export interface Cle {
  t: number
  oeil: Point
  vise: Point
  /** La visée tirée vers quelqu'un d'autre, de cette part : pour garder les deux à l'image. */
  aussi?: readonly [Ancre, part: number]
  champ: number
  /** L'horizon qui penche, en radians. */
  roulis?: number
}

const CLES: readonly Cle[] = [
  // Bas, derrière son épaule : lui, en face.
  { t: 0, oeil: ['elle', 2.3, 1.25, 1.1], vise: ['lui', 0, 1.1, 0], champ: 44 },
  { t: 0.8, oeil: ['elle', 1.5, 0.9, 0.8], vise: ['lui', 0, 0.7, 0], champ: 46 },
  // Elle passe par-dessus la camionnette avec l'encre jusqu'à la première voiture, et monte avec elle.
  { t: 1.15, oeil: ['lui', -0.8, 3.7, 3], vise: ['v1', 0, 0.3, 0], champ: 54 },
  { t: 1.6, oeil: ['v1', 2.4, 0.8, 4.4], vise: ['v1', 0, 0.1, 0], champ: 54, roulis: 0.1 },
  { t: 2.4, oeil: ['v1', 2.8, -1.3, 5.4], vise: ['v1', 0, 0.1, 0], champ: 58, roulis: -0.12 },
  // Elle recule derrière elle : les trois sont en l'air autour de lui.
  { t: 3.4, oeil: ['elle', 3.2, 0.9, 2.2], vise: ['lui', -0.5, 2.9, 0], champ: 66 },
  { t: 4.3, oeil: ['elle', 2.1, 1.3, -0.9], vise: ['lui', 0, 2.3, -0.6], champ: 54 },
  // Elle court avec elle, l'objectif descend au ras de la dalle.
  { t: 5.1, oeil: ['elle', 1, 0.75, 2.4], vise: ['elle', -1.4, 0.8, 0], champ: 56, roulis: -0.05 },
  { t: 5.75, oeil: ['elle', -0.6, 0.25, 2.3], vise: ['elle', -0.5, 0.9, 0], champ: 62, roulis: -0.14 },
  // Sous la voiture, couchée avec elle.
  { t: 6.15, oeil: ['elle', 1.9, 0.22, 1.3], vise: ['elle', -0.3, 0.85, 0], champ: 62, roulis: -0.26 },
  // Elle part avec la voiture renvoyée.
  { t: 6.75, oeil: ['elle', 3.2, 0.3, 2.6], vise: ['elle', 0, 0.8, 0], aussi: ['v1', 0.5], champ: 66, roulis: 0.18 },
  { t: 7.35, oeil: ['v1', 3.6, 0.7, -1.4], vise: ['lui', 0, 1.3, 0.6], champ: 54, roulis: 0.08 },
  // Il saute, la voiture s'écrase derrière lui.
  { t: 8.05, oeil: ['lui', 2.8, 0.5, 2.6], vise: ['lui', -0.8, 1, -1.2], champ: 52 },
  { t: 8.75, oeil: ['lui', 5.4, 0.7, 0.6], vise: ['v2', 0, -0.6, 0], aussi: ['lui', 0.45], champ: 56 },
  // Près d'elle quand ses deux paumes claquent : elle décolle.
  { t: 9.15, oeil: ['elle', 3, 0.5, 1.8], vise: ['elle', -0.3, 0.9, 0], aussi: ['v2', 0.2], champ: 58 },
  { t: 9.45, oeil: ['elle', 3.2, 0.3, 1.2], vise: ['v2', 0, -0.4, 0], aussi: ['elle', 0.45], champ: 60 },
  // De dos quand elle pousse de côté : on voit chaque bras partir et l'explosion claquer.
  { t: 9.85, oeil: ['elle', 3.6, 0.1, 0.5], vise: ['elle', -1.2, 0.3, 0], champ: 66, roulis: 0.08 },
  { t: 10.35, oeil: ['elle', 3.4, 0.5, -0.6], vise: ['elle', -1.2, 0.2, 0], champ: 64, roulis: -0.12 },
  { t: 10.7, oeil: ['elle', 1.4, 0.4, 3.4], vise: ['v2', 1, 0, 0], aussi: ['elle', 0.55], champ: 64, roulis: 0.26 },
  { t: 10.95, oeil: ['elle', 1.9, 0.4, 2], vise: ['v2', 0.9, -0.1, 0], aussi: ['elle', 0.35], champ: 58, roulis: 0.12 },
  // Derrière la voiture renvoyée, jusqu'à la lame.
  { t: 11.3, oeil: ['v2', 6, 1.5, 1.4], vise: ['lui', 0, 1.4, 0], champ: 60 },
  { t: 11.7, oeil: ['lui', 6.4, 2.4, 3.6], vise: ['lui', 0, 1.6, -0.4], aussi: ['elle', 0.45], champ: 68, roulis: -0.12 },
  // Elle fond sur lui, la cheville prise : on recule et on monte, hors de la ronde.
  { t: 12.2, oeil: ['elle', 2.2, 1, 3.4], vise: ['elle', 0, 0.5, 0], aussi: ['lui', 0.2], champ: 60 },
  { t: 12.55, oeil: ['lui', 6.4, 4.4, 6.6], vise: ['elle', 0, 0.4, 0], aussi: ['lui', 0.15], champ: 66, roulis: 0.2 },
  // Lâchée : on part avec elle, derrière, à toute allure.
  { t: 12.95, oeil: ['elle', -2.8, 0.2, 1.6], vise: ['elle', 1.4, 0.3, 0], champ: 68, roulis: 0.05 },
  { t: 13.25, oeil: ['elle', -2.4, 0.3, 1.4], vise: ['elle', 0.8, 0.4, 0], champ: 80, roulis: -0.24 },
  // De flanc pour le frein : l'explosion derrière elle, les jambes qui partent devant.
  { t: 13.6, oeil: ['elle', -0.6, 0.3, 3.6], vise: ['elle', 0.5, 0.7, 0], champ: 58, roulis: -0.06 },
  { t: 14, oeil: ['elle', 0.8, 0.6, 3], vise: ['elle', 0, 0.8, 0], champ: 52 },
  // Par-dessus son épaule : la dernière lui arrive dessus.
  { t: 14.45, oeil: ['elle', 1.8, 1.3, 2.4], vise: ['v3', 0, 0, 0], aussi: ['elle', 0.55], champ: 60, roulis: -0.1 },
  { t: 15, oeil: ['elle', 1.2, 0.5, 2.8], vise: ['elle', -1.4, 0.9, 0], champ: 58, roulis: -0.22 },
  // Elle plonge avec la voiture jusqu'à lui.
  { t: 15.3, oeil: ['elle', 2.6, 0.9, 2.8], vise: ['v3', 0, 0, 0], aussi: ['elle', 0.35], champ: 64, roulis: -0.18 },
  { t: 15.75, oeil: ['lui', 6, 2.6, 3], vise: ['lui', 0, 1.2, 0], aussi: ['elle', 0.3], champ: 64, roulis: -0.1 },
  { t: 16.1, oeil: ['elle', 3.6, 0.8, 2.6], vise: ['elle', 0, 0.7, 0], aussi: ['lui', 0.3], champ: 64, roulis: 0.1 },
  { t: 16.5, oeil: ['elle', 3, 0.2, 2.2], vise: ['lui', 0, 1, 0], aussi: ['elle', 0.65], champ: 60 },
  // Elle retombe ; on tourne autour de son épaule et on le découvre.
  { t: 17.3, oeil: ['elle', 3.2, 0.9, 1.8], vise: ['lui', 0.6, 1, 0], champ: 52 },
  { t: 18.1, oeil: ['elle', 2.6, 1.3, 1.1], vise: ['lui', 0, 0.8, 0], champ: 46 },
  { t: 18.9, oeil: ['elle', 1.3, 1.45, 0.75], vise: ['lui', 0, 0.65, 0], champ: 40 },
  { t: 19.5, oeil: ['elle', 0.3, 1.2, 1.4], vise: ['lui', 0, 0.65, 0], champ: 39 },
  { t: 20.5, oeil: ['lui', 2.6, 0.75, 1.5], vise: ['lui', 0, 0.65, 0], champ: 38 },
]

/** De combien elle tourne encore, par seconde d'attente, et jusqu'où, en radians. */
const [TOURNE, AU_PLUS] = [0.42, 0.9]

export class Camera {
  private elan = 0
  private readonly cadre: Cadre = { oeil: new THREE.Vector3(), vise: new THREE.Vector3(), champ: 50, roulis: 0 }
  private readonly points = Array.from({ length: 4 }, () => [new THREE.Vector3(), new THREE.Vector3()] as const)
  private readonly autre = new THREE.Vector3()

  /** Les clés de la prise, et la dalle sous laquelle l'objectif ne descend pas. Sans rien, celles du final. */
  constructor(
    private readonly cles: readonly Cle[] = CLES,
    private readonly dalle: number = ARENE.y,
  ) {}

  revenir(): void {
    this.elan = 0
  }

  /** `ancre` : où est chacun à un instant. */
  cadrer(t: number, dt: number, attend: boolean, ancre: (nom: Ancre, t: number, sortie: THREE.Vector3) => THREE.Vector3): Cadre {
    let i = 0
    while (i < this.cles.length - 2 && t >= this.cles[i + 1]!.t) i++
    const voisines = [Math.max(0, i - 1), i, i + 1, Math.min(this.cles.length - 1, i + 2)].map((n) => this.cles[n]!)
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
    const [avant, de, a, apres] = voisines as [Cle, Cle, Cle, Cle]
    const duree = a.t - de.t
    const u = Math.min(1, Math.max(0, (t - de.t) / duree))
    const [u2, u3] = [u * u, u * u * u]
    const poids = [2 * u3 - 3 * u2 + 1, (u3 - 2 * u2 + u) * duree, 3 * u2 - 2 * u3, (u3 - u2) * duree] as const
    const courbe = (v0: number, v1: number, v2: number, v3: number): number => {
      const [m, n] = [a.t > avant.t ? (v2 - v0) / (a.t - avant.t) : 0, apres.t > de.t ? (v3 - v1) / (apres.t - de.t) : 0]
      return poids[0] * v1 + poids[1] * (i === 0 ? 0 : m) + poids[2] * v2 + poids[3] * (i + 2 >= this.cles.length ? 0 : n)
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
