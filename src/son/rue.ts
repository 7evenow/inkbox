import { palier } from '../commun/maths'
import type { Rue } from '../simulation/rue/rue'
import type { Boucle } from './atelier'
import type { Son } from './son'

/** On n'entend plus rien d'une voiture à cette distance, en mètres. */
const PORTEE = 38

/** Celui qui écoute : l'œil de la caméra. `matrixWorld` dit où est sa droite. */
interface Oreille {
  readonly position: { x: number; y: number; z: number }
  readonly matrixWorld: { elements: ArrayLike<number> }
}

/** Le bruit de la rue : la pluie, les voitures qui passent sur le sol mouillé, et leurs klaxons. */
export class BruitsDeRue {
  private pluie: Boucle | null = null
  private pneus: Boucle | null = null
  private moteur: Boucle | null = null

  constructor(private readonly son: Son) {}

  klaxonner({ x, z }: { x: number; z: number }, oreille: Oreille): void {
    const { atelier } = this.son
    const [loin, cote] = placer(x, z, oreille)
    const force = 0.16 * palier(PORTEE, 4, loin)
    if (!atelier || force <= 0) return
    // Deux notes tenues, un petit coup puis un long.
    for (const [retard, duree] of [[0, 0.13], [0.2, 0.42]] as const) {
      for (const de of [392, 494]) atelier.note({ de, duree, force, retard, onde: 'sawtooth' })
      atelier.souffle({ de: 900, vers: 700, duree, force: force * 0.6, retard, cote })
    }
  }

  /** `nuit` et `averse` : de 0 à 1. */
  suivre({ voitures: { toutes }, eveillee }: Rue, oreille: Oreille, nuit: number, averse: number): void {
    const { atelier } = this.son
    if (!atelier) return
    this.pluie ??= atelier.boucle(0.35)
    this.pneus ??= atelier.boucle(0.6)
    this.moteur ??= atelier.boucle(2.5)
    this.pluie.regler(nuit * averse * 0.1, 3400)
    let [force, vite] = [0, 0]
    if (eveillee) {
      for (const { x, z, vitesse, attente } of toutes) {
        const ici = attente > 0 ? 0 : palier(PORTEE, 3, placer(x, z, oreille)[0]) ** 2
        if (ici > force) [force, vite] = [ici, vitesse]
      }
    }
    this.pneus.regler(force * Math.min(1, vite / 9) * 0.3, 900 + vite * 130)
    this.moteur.regler(force * 0.24, 85 + vite * 9)
  }
}

/** À quelle distance est ce point, et de quel côté : de -1, à gauche, à 1. */
function placer(x: number, z: number, { position, matrixWorld: { elements } }: Oreille): [loin: number, cote: number] {
  const [dx, dz] = [x - position.x, z - position.z]
  const loin = Math.hypot(dx, dz)
  return [loin, ((dx * elements[0]! + dz * elements[2]!) / (loin || 1)) * 0.7]
}
