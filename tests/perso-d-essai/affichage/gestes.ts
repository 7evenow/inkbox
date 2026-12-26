import { Gestes } from '../../../src/affichage/gestes'
import type { Vue } from '../../../src/affichage/vue'
import type { Reglages } from '../../../src/reglages'

/** Le temps de son geste, en secondes. */
const DUREE = 0.5

/** Ses gestes : ceux de tout le monde, et celui de son bond. Sans animation à lui, il prend « Envol », qui est à tous. */
export class GestesDEssai extends Gestes {
  protected override choisir(vue: Vue, reglages: Reglages, dt: number): void {
    if (vue.mouvement === 'bond') this.faire('Envol', Math.min(1, vue.depuisDebut / DUREE))
    else super.choisir(vue, reglages, dt)
  }
}
