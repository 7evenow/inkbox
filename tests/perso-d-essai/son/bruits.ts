import { Bruits } from '../../../src/son/bruits'
import type { Evenement } from '../simulation/evenements'

/** Ses bruits : ceux de tout le monde, et celui de son bond. */
export class BruitsDEssai extends Bruits {
  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    if (evenement.nom === 'bond') this.atelier?.note({ de: 180, vers: 720, duree: 0.25, force: 0.3 })
  }
}
