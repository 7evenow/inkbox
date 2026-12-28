/**
 * La caméra du final : une seule prise, comme les scènes à touches de Spider-Man. Chaque clé dit d'où l'on regarde et quoi, à partir
 * de quelqu'un ou d'une voiture : la caméra le suit donc, et passe d'une clé à la suivante par une courbe, sans jamais couper.
 * Pendant qu'on attend un appui, tout se fige mais elle continue de tourner autour ; à l'appui, elle revient d'un fouetté.
 */

import * as THREE from 'three'
import type { Cadre } from '../duel/duel'
import { ARENE } from './partition'

export type Ancre = 'elle' | 'lui' | 'v1' | 'v2' | 'v3'
/** Un point à partir d'une ancre : vers l'est, en hauteur, vers le sud, en mètres. */
type Point = readonly [Ancre, a: number, h: number, b: number]

interface Cle {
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
  // Dans son dos quand l'explosion la lance.
  { t: 9.35, oeil: ['elle', 3.2, 0.6, 1.2], vise: ['v2', 0, -0.4, 0], aussi: ['elle', 0.45], champ: 60 },
  { t: 9.85, oeil: ['elle', 2.4, -0.5, 0.2], vise: ['elle', -2.4, 1, 0], champ: 68, roulis: 0.1 },
  { t: 10.4, oeil: ['elle', 1.6, 0.4, 3], vise: ['v2', 1, 0, 0], aussi: ['elle', 0.45], champ: 64, roulis: 0.34 },
  { t: 10.95, oeil: ['elle', 1.9, 0.4, 2], vise: ['v2', 0.9, -0.1, 0], aussi: ['elle', 0.35], champ: 58, roulis: 0.12 },
  // Derrière la voiture renvoyée, jusqu'à la lame.
  { t: 11.3, oeil: ['v2', 6, 1.5, 1.4], vise: ['lui', 0, 1.4, 0], champ: 60 },
  { t: 11.65, oeil: ['lui', 5.8, 2.2, 1.6], vise: ['lui', 0, 1.4, 0], champ: 62, roulis: -0.12 },
  // Prise à la cheville : la caméra fait presque le tour, toujours dans le même sens, lui en dessous.
  { t: 12.2, oeil: ['elle', 1.8, 0.7, 3.2], vise: ['elle', 0, 0.4, 0], aussi: ['lui', 0.15], champ: 58 },
  { t: 12.7, oeil: ['elle', -0.4, 1.8, 3.6], vise: ['elle', 0, 0.7, 0], aussi: ['lui', 0.18], champ: 64, roulis: 0.22 },
  { t: 13.25, oeil: ['elle', -3, 0.9, 1.6], vise: ['elle', 0, 0.85, 0], aussi: ['lui', 0.1], champ: 64, roulis: 0.05 },
  { t: 13.85, oeil: ['elle', -2.5, 1, -2.5], vise: ['elle', 0, 0.4, 0], champ: 60, roulis: -0.18 },
  // Libre, elle file au ciel : on passe sous elle, et le tour se finit en la rattrapant.
  { t: 14.35, oeil: ['elle', 0.3, -1.1, -1.4], vise: ['elle', 0, 0.8, 0], champ: 60, roulis: 0.16 },
  { t: 14.95, oeil: ['elle', 2.6, 0.3, -0.8], vise: ['elle', -1.2, 0.2, 0], champ: 60, roulis: 0.05 },
  { t: 15.4, oeil: ['elle', 2, 1.9, 0.9], vise: ['v3', 0.6, -0.4, 0], champ: 54, roulis: -0.15 },
  { t: 16, oeil: ['elle', 1, 0.7, 2.3], vise: ['elle', -1.3, 0.9, 0], champ: 56, roulis: -0.24 },
  // Elle plonge avec la voiture jusqu'à lui.
  { t: 16.3, oeil: ['elle', 2.6, 0.6, 3], vise: ['v3', 0, 0, 0], aussi: ['elle', 0.4], champ: 64, roulis: -0.18 },
  { t: 16.7, oeil: ['lui', 5.6, 2.8, 3.8], vise: ['lui', 0, 1.2, 0], aussi: ['elle', 0.3], champ: 62, roulis: -0.1 },
  { t: 17.3, oeil: ['elle', 3.2, 0.7, 2.6], vise: ['lui', 0.6, 1, 0], champ: 56 },
  // Elle tourne autour de son épaule et le découvre.
  { t: 18.5, oeil: ['elle', 2.6, 1.3, 1.1], vise: ['lui', 0, 0.8, 0], champ: 46 },
  { t: 19.6, oeil: ['elle', 1.3, 1.45, 0.75], vise: ['lui', 0, 0.65, 0], champ: 40 },
  { t: 20.3, oeil: ['elle', 0.3, 1.2, 1.4], vise: ['lui', 0, 0.65, 0], champ: 39 },
  { t: 21.5, oeil: ['lui', 2.6, 0.75, 1.5], vise: ['lui', 0, 0.65, 0], champ: 38 },
]

/** De combien elle tourne encore, par seconde d'attente, et jusqu'où, en radians. */
const [TOURNE, AU_PLUS] = [0.42, 0.9]

export class Camera {
  private elan = 0
  private readonly cadre: Cadre = { oeil: new THREE.Vector3(), vise: new THREE.Vector3(), champ: 50, roulis: 0 }
  private readonly points = Array.from({ length: 4 }, () => [new THREE.Vector3(), new THREE.Vector3()] as const)
  private readonly autre = new THREE.Vector3()

  revenir(): void {
    this.elan = 0
  }

  /** `ancre` : où est chacun à un instant. */
  cadrer(t: number, dt: number, attend: boolean, ancre: (nom: Ancre, t: number, sortie: THREE.Vector3) => THREE.Vector3): Cadre {
    let i = 0
    while (i < CLES.length - 2 && t >= CLES[i + 1]!.t) i++
    const voisines = [Math.max(0, i - 1), i, i + 1, Math.min(CLES.length - 1, i + 2)].map((n) => CLES[n]!)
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
      return poids[0] * v1 + poids[1] * (i === 0 ? 0 : m) + poids[2] * v2 + poids[3] * (i + 2 >= CLES.length ? 0 : n)
    }
    for (const [rang, sortie] of [this.cadre.oeil, this.cadre.vise].entries()) {
      for (const axe of ['x', 'y', 'z'] as const) sortie[axe] = courbe(this.points[0]![rang]![axe], this.points[1]![rang]![axe], this.points[2]![rang]![axe], this.points[3]![rang]![axe])
    }
    this.cadre.champ = courbe(avant.champ, de.champ, a.champ, apres.champ)
    this.cadre.roulis = courbe(avant.roulis ?? 0, de.roulis ?? 0, a.roulis ?? 0, apres.roulis ?? 0)

    this.elan = attend ? Math.min(AU_PLUS, this.elan + dt * TOURNE) : this.elan * Math.exp(-dt * 7)
    if (this.elan > 1e-3) this.cadre.oeil.sub(this.cadre.vise).applyAxisAngle(HAUT, this.elan).add(this.cadre.vise)
    this.cadre.oeil.y = Math.max(ARENE.y + 0.18, this.cadre.oeil.y)
    return this.cadre
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
