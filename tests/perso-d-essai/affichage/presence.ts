import { Consignes } from '../../../src/affichage/consignes'
import { Perso } from '../../../src/affichage/perso'
import { Poussiere } from '../../../src/affichage/poussiere'
import { type Outils, type Parties, Presence } from '../../../src/affichage/presence'
import { Vue } from '../../../src/affichage/vue'
import type { Evenement } from '../simulation/evenements'
import type { Jeu } from '../simulation/jeu'
import { BruitsDEssai } from '../son/bruits'
import { Anneau } from './anneau'
import { GestesDEssai } from './gestes'

/** Ce dont il est fait : ses gestes et ses bruits à lui, et le reste de la base. */
function lesSiennes({ moule, loge, son }: Outils<Jeu>): Parties {
  const corps = new Perso(moule)
  return { corps, vue: new Vue(), gestes: new GestesDEssai(corps), poussiere: new Poussiere(loge), bruits: new BruitsDEssai(son), consignes: new Consignes() }
}

/** Lui, à l'image et à l'oreille : ce que fait la base, et son anneau. */
export class PresenceDEssai extends Presence<Parties, Jeu> {
  private readonly anneau: Anneau

  constructor(outils: Outils<Jeu>) {
    super(outils, lesSiennes(outils))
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
