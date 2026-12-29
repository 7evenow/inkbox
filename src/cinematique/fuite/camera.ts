/**
 * La prise de la fuite, d'une seule traite comme celle du final (`../final/camera.ts`), dont elle reprend la dernière image :
 * elle tourne autour de lui pendant qu'il rappelle son encre, se relève avec lui, vient à son visage, puis file avec l'encre
 * jusqu'à la cage et regarde au fond avant de revenir à elle.
 */

import * as THREE from 'three'
import type { Cadre, Supplement } from '../duel/duel'
import { placer } from '../duel/duel'
import type { Partition } from '../duel/partition'
import { type Ancre, Camera, type Cle } from '../final/camera'
import { ARENE, CHEMINS, DISPARU, LUI, TROU } from './partition'

/** Par où passe la tête de l'encre : quand, et où. La caméra la suit là. */
const ENCRE: readonly (readonly [t: number, a: number, h: number, b: number])[] = [
  [DISPARU, LUI.a, 1.1, LUI.b],
  [15, -2, 0.15, LUI.b],
  [15.8, 4, 0.1, 1.6],
  [16.5, 11, 0.1, 0.4],
  [17.1, TROU[0], -0.4, TROU[2]],
]

export const CLES: readonly Cle[] = [
  // La dernière image du final.
  { t: 0, oeil: ['lui', 2.6, 0.75, 1.5], vise: ['lui', 0, 0.65, 0], champ: 38 },
  { t: 1, oeil: ['lui', 2.3, 0.6, 1.35], vise: ['lui', 0, 0.62, 0], champ: 40 },
  // Au ras de ses mains quand elles se posent.
  { t: 1.9, oeil: ['lui', 1.7, 0.3, 1.1], vise: ['lui', 0.2, 0.45, 0], champ: 50, roulis: -0.09 },
  // L'encre passe sous l'objectif.
  { t: 2.7, oeil: ['lui', 3.3, 0.35, -0.7], vise: ['lui', -0.4, 0.45, 0], champ: 64, roulis: 0.15 },
  { t: 3.5, oeil: ['lui', 1.1, 1.7, -4.2], vise: ['lui', 0, 0.55, 0], champ: 66, roulis: 0.05 },
  { t: 4.3, oeil: ['lui', -2.8, 2.6, -2], vise: ['lui', 0.3, 0.5, 0], aussi: ['elle', 0.25], champ: 58, roulis: -0.1 },
  { t: 5.1, oeil: ['lui', -2.5, 0.65, 1.7], vise: ['lui', 0, 0.8, 0], champ: 52 },
  // Il se relève : bas, de flanc.
  { t: 6, oeil: ['lui', 0.5, 0.3, 2.8], vise: ['lui', 0.1, 0.75, 0], champ: 48, roulis: 0.06 },
  { t: 7.2, oeil: ['lui', 2.3, 0.5, 2], vise: ['lui', 0, 1, 0], champ: 46, roulis: 0.11 },
  // Son visage, en tournant devant lui.
  { t: 8.6, oeil: ['lui', 2.8, 1.15, 1], vise: ['lui', 0, 1.15, 0], champ: 40 },
  { t: 9.8, oeil: ['lui', 1.8, 1.4, 0.7], vise: ['lui', 0, 1.34, 0], champ: 37 },
  { t: 11.6, oeil: ['lui', 1.55, 1.3, -0.6], vise: ['lui', 0, 1.4, 0], champ: 34, roulis: -0.05 },
  { t: 12.4, oeil: ['lui', 3.3, 1.7, -1.7], vise: ['lui', 0, 1.2, 0], champ: 42 },
  // Derrière elle quand elle s'élance.
  { t: 13.05, oeil: ['elle', 2.3, 1.5, -1.4], vise: ['lui', 0, 1.1, 0], champ: 52, roulis: -0.06 },
  { t: 13.7, oeil: ['elle', 1.9, 0.6, -2.3], vise: ['lui', 0, 0.95, 0], aussi: ['elle', 0.25], champ: 60, roulis: -0.14 },
  // Il éclate.
  { t: DISPARU, oeil: ['lui', 3.3, 1.2, -3.6], vise: ['lui', 0.3, 1.1, 0], champ: 62 },
  { t: 14.85, oeil: ['lui', 3.8, 2.3, -3.2], vise: ['encre', 0, 0, 0], champ: 72, roulis: 0.2 },
  // On file avec l'encre, au ras de la dalle, et on la dépasse, elle.
  { t: 15.6, oeil: ['encre', -3.3, 0.85, 1.7], vise: ['encre', 1.6, 0, 0], champ: 74, roulis: -0.16 },
  { t: 16.35, oeil: ['encre', -3, 1.3, 1], vise: ['encre', 1.3, -0.2, 0], champ: 66, roulis: 0.08 },
  // Elle se jette dans la cage : on la regarde descendre.
  { t: 17.1, oeil: ['encre', -2.1, 2.3, 1.5], vise: ['encre', 0.2, 0, 0], champ: 54 },
  { t: 18.3, oeil: ['encre', -1.1, 3.2, 0.7], vise: ['encre', 0.1, -0.5, 0], champ: 48 },
  // Elle arrive au bord.
  { t: 19.6, oeil: ['elle', 2.3, 1.9, 1.9], vise: ['elle', 0.4, 0.7, -0.2], champ: 46 },
  { t: 21.2, oeil: ['elle', 2.3, 0.45, -0.9], vise: ['elle', 0, 1.2, 0], champ: 40 },
  { t: 23, oeil: ['elle', 3.6, 2.2, -2.1], vise: ['elle', 0, 1, 0], champ: 42 },
]

export class PriseDeLaFuite implements Supplement {
  private readonly camera = new Camera(CLES, ARENE.y)

  avancer(): void {}

  filmer(t: number, dt: number, attend: boolean, _partition: Partition): Cadre {
    return this.camera.cadrer(t, dt, attend, ancre)
  }
}

const ICI = new THREE.Vector3()

function ancre(nom: Ancre, t: number, sortie: THREE.Vector3): THREE.Vector3 {
  if (nom === 'encre') {
    let i = 0
    while (i < ENCRE.length - 2 && t >= ENCRE[i + 1]![0]) i++
    const [p, q] = [ENCRE[i]!, ENCRE[i + 1]!]
    const u = Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0])))
    return sortie.set(ARENE.x + p[1] + (q[1] - p[1]) * u, ARENE.y + p[2] + (q[2] - p[2]) * u, ARENE.z + p[3] + (q[3] - p[3]) * u)
  }
  const qui = nom === 'elle' ? 'elle' : 'lui'
  // Sa place moyenne sur un instant, sans ses à-coups. Lui parti, on reste là où il était.
  sortie.set(0, 0, 0)
  for (let k = -2; k <= 2; k++) {
    const quand = t + k * 0.07
    placer(ARENE, CHEMINS[qui], qui === 'lui' ? Math.min(quand, DISPARU) : quand, ICI)
    sortie.addScaledVector(ICI, 0.2)
  }
  return sortie
}
