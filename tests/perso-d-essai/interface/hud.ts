import './hud.css'
import { creer } from '../../../src/interface/elements'
import type { Hud } from '../../../src/interface/hud'
import type { PresenceDEssai } from '../affichage/presence'

/** Son HUD : les bonds qui lui restent. */
export class HudDEssai implements Hud {
  private readonly bonds = creer('p', { class: 'bonds' })

  constructor(
    private readonly presence: PresenceDEssai,
    racine: HTMLElement,
  ) {
    racine.append(this.bonds)
  }

  reagir(): void {}

  montrer(): void {
    this.bonds.textContent = '●'.repeat(this.presence.outils.jeu.pouvoirs.reste)
  }
}
