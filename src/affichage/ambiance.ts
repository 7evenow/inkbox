import { borner } from '../commun/maths'
import type { Reglages } from '../reglages'
import type { Zone } from '../ville/elements'
import { HEURES } from './heros/effets'

/** Temps pour que la nuit tombe, ou que le jour revienne, en secondes. */
const DUREE = 2.6

export const dansLaZone = ({ x: [x1, x2], z: [z1, z2] }: Zone, x: number, z: number): boolean => x > x1 && x < x2 && z > z1 && z < z2

/** L'heure qu'il est, là où il est. */
export class Ambiance {
  private avance = 0

  constructor(private readonly zone: Zone | undefined) {}

  /** De 0, le jour, à 1, la nuit : elle part et arrive en douceur. */
  get nuit(): number {
    const t = this.avance
    return t * t * (3 - 2 * t)
  }

  /** Passe d'un coup au jour, ou à la nuit. Rend de quoi revenir à l'heure qu'il était. */
  sauter(nuit: boolean): () => void {
    const avant = this.avance
    this.avance = nuit ? 1 : 0
    return () => void (this.avance = avant)
  }

  avancer({ x, z }: { x: number; z: number }, { ambiance }: Reglages, dt: number): void {
    const choisie = HEURES[ambiance.heure]
    const ici = choisie ? choisie.nuit > 0 : ambiance.partout > 0 || (this.zone !== undefined && dansLaZone(this.zone, x, z))
    this.avance = borner(this.avance + ((ici ? 1 : -1) * dt) / DUREE, 0, 1)
  }
}
