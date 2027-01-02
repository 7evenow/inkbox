import { borner } from '../commun/maths'
import { averse, type Reglages } from '../reglages'
import type { Zone } from '../ville/elements'
import { type Air, HEURES, type Lieu, LIEUX, SOUS_LA_PLUIE } from './heros/effets'

/** Temps pour que la nuit tombe, ou que le jour revienne, en secondes. */
const DUREE = 2.6
/** Et pour que le brouillard et les particules d'un lieu fassent place à ceux d'un autre. */
const PASSAGE = 1.4
/** Dans la ville : plus bas que ça, il est dans le métro ; plus haut, sur les toits. En mètres. */
const [SOUS_TERRE, TOITS] = [-0.9, 4]

export const dansLaZone = ({ x: [x1, x2], z: [z1, z2] }: Zone, x: number, z: number): boolean => x > x1 && x < x2 && z > z1 && z < z2

/** L'heure qu'il est, là où il est. */
export class Ambiance {
  private avance = 0
  /** Le brouillard et les particules, là où il est (voir `effets.ts`). */
  readonly air: Air = { ...LIEUX.salle }
  private ouvert = false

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

  private lieu(x: number, y: number, z: number): Lieu {
    if (!this.zone || !dansLaZone(this.zone, x, z)) return 'salle'
    return y < SOUS_TERRE ? 'dessous' : y > TOITS ? 'toit' : 'rue'
  }

  avancer({ x, y, z }: { x: number; y: number; z: number }, { ambiance }: Reglages, dt: number): void {
    const choisie = HEURES[ambiance.heure]
    const lieu = this.lieu(x, y, z)
    const ici = choisie ? choisie.nuit > 0 : ambiance.partout > 0 || lieu !== 'salle'
    const voulu: Air = { ...LIEUX[lieu] }
    // Il ne pleut que la nuit, et pas sous terre.
    if (ici && lieu !== 'dessous' && averse(ambiance) > 0) for (const quoi of ['brume', 'grains', 'petales'] as const) voulu[quoi] *= SOUS_LA_PLUIE[quoi]
    const part = this.ouvert ? 1 - Math.exp((-dt / PASSAGE) * 3) : 1
    this.ouvert = true
    for (const quoi of ['brume', 'grains', 'petales'] as const) this.air[quoi] += (voulu[quoi] - this.air[quoi]) * part
    this.avance = borner(this.avance + ((ici ? 1 : -1) * dt) / DUREE, 0, 1)
  }
}
