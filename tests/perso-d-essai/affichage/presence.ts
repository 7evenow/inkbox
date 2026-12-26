import { deBase, type Outils, type Parties, Presence } from '../../../src/affichage/presence'
import type { Evenement } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { BruitsDEssai } from '../son/bruits'
import { Anneau } from './anneau'

/** Lui, à l'image et à l'oreille : tout ce que fait la base, avec ses bruits à lui et son anneau. */
export class PresenceDEssai extends Presence<Parties, Jeu> {
  private readonly anneau: Anneau

  constructor(outils: Outils<Jeu>) {
    super(outils, { ...deBase(outils), bruits: new BruitsDEssai(outils.son) })
    this.anneau = new Anneau(outils.loge)
  }

  override reagir(evenement: Evenement): void {
    super.reagir(evenement)
    if (evenement.nom === 'bond') this.anneau.partir(this.parties.vue)
  }

  override suivre(dt: number, dtReel: number): void {
    super.suivre(dt, dtReel)
    this.anneau.avancer(dt)
  }
}
