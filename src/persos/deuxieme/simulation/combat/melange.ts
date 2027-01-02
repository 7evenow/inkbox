import { hasard } from '../../../../commun/maths'
import { COMBOS, type Combo } from './coups-de-boxe'

/** Il choisit son combo : tous passent avant qu'un ne revienne, comme un paquet de cartes, et jamais deux fois de suite le même. */
export class Melange {
  private readonly tirage = hasard(61)
  private paquet: Combo[] = []
  private dernier: Combo | null = null

  /** `impose` : le numéro de celui que le joueur veut revoir, à partir de 1. À 0, elle choisit. */
  tirer(impose: number): Combo {
    const voulu = COMBOS[impose - 1]
    if (voulu) return voulu
    if (this.paquet.length === 0) this.battre()
    this.dernier = this.paquet.pop()!
    return this.dernier
  }

  private battre(): void {
    const neuf = [...COMBOS]
    for (let i = neuf.length - 1; i > 0; i--) {
      const j = Math.floor(this.tirage() * (i + 1));
      [neuf[i], neuf[j]] = [neuf[j]!, neuf[i]!]
    }
    // Le prochain est au bout : il ne répète pas le dernier donné.
    if (neuf.at(-1) === this.dernier) neuf.reverse()
    this.paquet = neuf
  }
}
