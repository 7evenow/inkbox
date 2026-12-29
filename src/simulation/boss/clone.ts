import type { Effet } from '../adversaires/effets'
import type { Mannequin as SaPlace } from '../../ville/elements'
import { Boss } from './boss'

/** Un double du boss. Il attaque comme lui, mais un seul coup le crève. */
export class Clone extends Boss {
  /** Depuis quand il est crevé, en secondes. Null : il tient. */
  creve: number | null = null

  constructor(place: SaPlace) {
    super(1, place)
  }

  override get debout(): boolean {
    return this.creve === null && !this.hors && !this.fondu
  }

  override recevoir(_coup: Effet, _dx: number, _dz: number, _arret: number): void {
    if (this.debout) this.creve = 0
  }

  override parer(): void {
    if (this.debout) this.creve = 0
  }

  override foudroyer(): void {
    if (this.debout) this.creve = 0
  }
}
