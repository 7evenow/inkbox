/**
 * La prise de la fuite, d'une seule traite comme celle du final (`../final/camera.ts`), dont elle reprend la dernière image :
 * elle tourne autour de lui pendant qu'il rappelle son encre, se relève avec lui, vient à son visage, puis file avec l'encre
 * jusqu'à la cage et regarde au fond avant de revenir à elle.
 */

import * as THREE from 'three'
import type { Cadre, Supplement } from '../duel/duel'
import { placer } from '../duel/duel'
import type { Partition } from '../duel/partition'
import { Camera } from '../film/prises'
import type { Ancre, Cle } from '../final/camera'
import { ARENE, CHEMINS, DISPARU, ENROULE, LUI, TROU } from './partition'

/** Ce que la tête de l'encre parcourt en s'arrachant de lui, avant de filer droit, en mètres. */
const DETOUR = 5

/**
 * La distance que la tête de ses coulées a couverte, `age` secondes après qu'elles ont commencé à s'enrouler. La même loi que
 * chez lui (`formes/reflux.ts`), recopiée : la scène ne va rien chercher chez un perso. `tests/fuite.test.ts` les compare.
 */
export function teteDeLEncre(age: number): number {
  const depuis = Math.max(0, age - 0.75 - 0.15)
  return 4.5 * depuis + 0.75 * depuis * depuis
}
export const CLES: readonly Cle[] = [
  // La dernière image du final.
  { t: 0, oeil: ['lui', 2.6, 0.75, 1.5], vise: ['lui', 0, 0.65, 0], champ: 38 },
  { t: 1, oeil: ['lui', 2.3, 0.6, 1.35], vise: ['lui', 0, 0.62, 0], champ: 40 },
  // Au ras de ses mains quand elles se posent. La camionnette est à l'ouest de lui, au nord : l'objectif n'y va pas.
  { t: 1.9, oeil: ['lui', 2.2, 0.35, 0.9], vise: ['lui', 0.2, 0.55, 0], champ: 50, roulis: -0.09 },
  // L'encre passe sous l'objectif.
  { t: 2.7, oeil: ['lui', 3.3, 0.35, -0.7], vise: ['lui', -0.4, 0.5, 0], champ: 64, roulis: 0.15 },
  { t: 3.5, oeil: ['lui', 2.2, 1.7, -3.8], vise: ['lui', 0, 0.6, 0], champ: 66, roulis: 0.05 },
  { t: 4.3, oeil: ['lui', 3.4, 2.6, -0.4], vise: ['lui', 0, 0.55, 0], champ: 58, roulis: -0.1 },
  { t: 5.1, oeil: ['lui', 2.8, 0.4, 1.8], vise: ['lui', 0, 0.8, 0], champ: 52 },
  // Il se relève : bas, de flanc.
  { t: 6, oeil: ['lui', 0.9, 0.3, 2.9], vise: ['lui', 0.1, 0.75, 0], champ: 48, roulis: 0.06 },
  { t: 7.2, oeil: ['lui', 3, 0.35, 2.5], vise: ['lui', 0, 0.95, 0], champ: 48, roulis: 0.13 },
  // Son visage, en tournant devant lui sans s'arrêter.
  { t: 8.6, oeil: ['lui', 3, 1, 0.7], vise: ['lui', 0, 0.95, 0], champ: 47, roulis: 0.02 },
  { t: 9.8, oeil: ['lui', 2.1, 1.3, -0.5], vise: ['lui', 0, 1.28, 0], champ: 38, roulis: -0.05 },
  { t: 11.6, oeil: ['lui', 1.4, 0.95, -1.6], vise: ['lui', 0, 1.33, 0], champ: 37, roulis: -0.1 },
  { t: 12.4, oeil: ['lui', 2.1, 1.45, -1.9], vise: ['lui', 0, 1.2, 0], champ: 41, roulis: -0.04 },
  // Derrière elle quand elle s'élance.
  { t: 13.05, oeil: ['elle', 2.9, 1.8, -1.5], vise: ['lui', 0, 0.85, 0], champ: 56, roulis: -0.06 },
  { t: 13.7, oeil: ['elle', 1.9, 0.6, -2.3], vise: ['lui', 0, 0.95, 0], aussi: ['elle', 0.25], champ: 60, roulis: -0.14 },
  // Il éclate.
  { t: DISPARU, oeil: ['lui', 3.3, 1.2, -3.6], vise: ['lui', 0.3, 1.1, 0], champ: 62 },
  { t: 15.1, oeil: ['lui', 3.8, 2.5, -3.2], vise: ['encre', -0.8, 0, 0], champ: 72, roulis: 0.2 },
  // En passant par son flanc, haut : droit d'un côté à l'autre, l'objectif plongeait dans son encre.
  { t: 15.55, oeil: ['lui', 0.4, 3.3, 3.8], vise: ['encre', 0.6, 0.2, 0], champ: 70, roulis: 0.04 },
  // On file avec l'encre, au ras de la dalle, et on la dépasse, elle.
  { t: 16, oeil: ['encre', -4.6, 1.9, 2], vise: ['encre', -0.2, 0, 0], champ: 74, roulis: -0.16 },
  { t: 17, oeil: ['encre', -4.2, 1.6, 1.4], vise: ['encre', -0.2, -0.1, 0], champ: 66, roulis: 0.08 },
  // Elle se jette dans la cage : on la regarde descendre.
  { t: 17.9, oeil: ['encre', 1.4, 3.3, 4.6], vise: ['encre', -1.6, 0.3, 0.3], champ: 56, roulis: -0.08 },
  { t: 18.9, oeil: ['encre', 2.3, 3.5, 2.6], vise: ['encre', -1, 0, 0], champ: 52 },
  // Elle arrive au bord.
  { t: 20, oeil: ['elle', 2.9, 2.3, 2.4], vise: ['elle', 0.3, 0.8, -0.2], champ: 51 },
  { t: 21.4, oeil: ['elle', 3.9, 0.8, -1.8], vise: ['elle', 0, 0.75, 0], champ: 52, roulis: 0.07 },
  { t: 23, oeil: ['elle', 4.4, 3.2, -3.4], vise: ['elle', -0.5, 0.75, 0], champ: 46 },
]

export class PriseDeLaFuite implements Supplement {
  private readonly camera = new Camera(CLES, ARENE.y)

  avancer(): void {}

  filmer(t: number, dt: number, attend: boolean, _partition: Partition): Cadre {
    return this.camera.cadrer(t, dt, attend, (nom, quand, sortie) => this.ancre(nom, quand, sortie) ?? sortie)
  }

  ancre(nom: Ancre, t: number, sortie: THREE.Vector3): THREE.Vector3 | null {
    return nom === 'lui' || nom === 'elle' || nom === 'encre' ? ancre(nom, t, sortie) : null
  }
}

const ICI = new THREE.Vector3()

function ancre(nom: Ancre, t: number, sortie: THREE.Vector3): THREE.Vector3 {
  if (nom === 'encre') {
    // Sur la droite qui va de lui à la trémie, là où en est la tête de ses coulées.
    const [da, db] = [TROU[0] - LUI.a, TROU[2] - LUI.b]
    const part = Math.min(1, Math.max(0, teteDeLEncre(t - ENROULE) - DETOUR) / Math.hypot(da, db))
    return sortie.set(ARENE.x + LUI.a + da * part, ARENE.y + 0.1, ARENE.z + LUI.b + db * part)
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
