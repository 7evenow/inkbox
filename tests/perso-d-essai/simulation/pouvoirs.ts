import { composer } from '../../../src/simulation/mouvements/table'
import { Pouvoirs } from '../../../src/simulation/pouvoirs'
import type { ReglagesDEssai } from '../reglages'
import { bond } from './bond'
import type { Jeu } from './jeu'

/** Un appui un peu trop tôt compte quand même, ce temps-là, en secondes. */
const PATIENCE = 0.2

/** Tout ce qu'il a de plus que la base : ses bonds. */
export class PouvoirsDEssai extends Pouvoirs {
  override readonly mouvements = composer({ 'saut de chat': [bond] })
  /** Temps restant pendant lequel un appui compte encore. */
  demande = 0
  /** Les bonds qui lui restent avant de toucher le sol. */
  reste = 0

  constructor(readonly reglages: ReglagesDEssai) {
    super()
  }

  override presser(_jeu: Jeu, action: string): boolean {
    if (action !== 'bond') return false
    this.demande = PATIENCE
    return true
  }

  override avancer(_jeu: Jeu, dt: number): void {
    this.demande -= dt
  }

  override toucherLeSol(): void {
    this.reste = this.reglages.bond.nombre
  }
}
