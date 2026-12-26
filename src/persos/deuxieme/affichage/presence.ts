import { deBase, type Outils, Presence } from '../../../affichage/presence'
import { Souplesse } from './souplesse'

/** Elle a tout de la base, et rien de plus. Ses étoffes et ses mèches suivent ses mouvements. */
export class PresenceDuDeuxieme extends Presence {
  private readonly souplesse: Souplesse

  constructor(outils: Outils) {
    super(outils, deBase(outils))
    this.souplesse = new Souplesse(this.parties.corps)
  }

  override bouger(dt: number): void {
    super.bouger(dt)
    this.souplesse.avancer(dt)
  }
}
