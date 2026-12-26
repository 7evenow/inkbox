import './hud.css'
import { creer } from '../../../interface/elements'
import type { Hud } from '../../../interface/hud'
import type { PresenceDuDeuxieme } from '../affichage/presence'
import type { Evenement } from '../simulation/evenements'

/** Là où il flotte, en mètres : à côté d'elle, et au-dessus de ses pieds. */
const [A_COTE, POITRINE] = [0.62, 1.15]
/** Une fois tout rendu, il reste encore ce temps-là, en secondes. */
const AU_REVOIR = 0.6

/** Son HUD : les propulsions qui lui restent, et ce qu'il lui reste de vol. Quand elle a tout, il se cache. */
export class HudDuDeuxieme implements Hud {
  private readonly reserve = creer('div', { id: 'explosions', 'aria-hidden': 'true' })
  private readonly charges = this.reserve.appendChild(creer('div', { class: 'charges' }))
  private readonly vol = this.reserve.appendChild(creer('div', { class: 'vol' }))
  private pretes = -1
  private depuisPlein = Infinity

  constructor(
    private readonly presence: PresenceDuDeuxieme,
    racine: HTMLElement,
  ) {
    racine.append(this.reserve)
  }

  reagir({ nom }: Evenement): void {
    if (nom !== 'à court') return
    this.charges.animate([0, -5, 5, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260 })
  }

  montrer(dt: number): void {
    const { outils: { camera }, parties: { vue } } = this.presence
    const { explosions, reserve, vol } = vue
    this.compter(Math.floor(explosions + 1e-6), reserve)
    this.vol.style.setProperty('--reste', vol.toFixed(3))
    this.vol.classList.toggle('entame', vol < 1)
    this.depuisPlein = explosions < reserve - 1e-6 || vol < 1 ? 0 : this.depuisPlein + dt
    const { lacet } = camera
    const ou = this.depuisPlein < AU_REVOIR ? camera.situer(vue.x - Math.cos(lacet) * A_COTE, vue.y + POITRINE, vue.z + Math.sin(lacet) * A_COTE) : null
    this.reserve.classList.toggle('visible', ou !== null)
    if (ou) this.reserve.style.transform = `translate(${(ou.x * innerWidth).toFixed(1)}px, ${(ou.y * innerHeight).toFixed(1)}px) translateY(-50%)`
  }

  private compter(pretes: number, total: number): void {
    const { charges } = this
    while (charges.childElementCount < total) charges.append(creer('i', {}))
    while (charges.childElementCount > total) charges.lastElementChild!.remove()
    if (pretes === this.pretes) return
    ;[...charges.children].forEach((charge, i) => {
      const prete = i >= total - pretes
      if (charge.classList.toggle('prete', prete) && i < total - this.pretes) charge.animate([0.3, 1.5, 1].map((taille) => ({ transform: `scale(${taille})` })), { duration: 240, easing: 'ease-out' })
    })
    this.pretes = pretes
  }
}
