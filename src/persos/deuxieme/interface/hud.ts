import './hud.css'
import { creer } from '../../../interface/elements'
import type { Hud } from '../../../interface/hud'
import type { PresenceDuDeuxieme } from '../affichage/presence'
import type { Evenement } from '../simulation/evenements'
import { viser } from '../simulation/viser'

/** Là où flotte sa jauge de vol, en mètres : à côté d'elle, et au-dessus de ses pieds. */
const [A_COTE, POITRINE] = [0.62, 1.15]
/** Une fois rendue, elle reste encore ce temps-là, en secondes. */
const AU_REVOIR = 0.6

/** Son HUD : la marque du toit où sa propulsion va la poser, et ce qu'il lui reste de vol. */
export class HudDuDeuxieme implements Hud {
  private readonly vol = creer('div', { id: 'vol', 'aria-hidden': 'true' })
  private readonly marque = creer('div', { id: 'atterrir', 'aria-hidden': 'true' })
  private depuisPlein = Infinity

  constructor(
    private readonly presence: PresenceDuDeuxieme,
    racine: HTMLElement,
  ) {
    racine.append(this.vol, this.marque)
  }

  reagir({ nom }: Evenement): void {
    if (nom === 'explosion') this.marque.animate([1.7, 1].map((taille) => ({ scale: String(taille) })), { duration: 180, easing: 'ease-out' })
  }

  montrer(dt: number): void {
    const { outils: { camera: { lacet }, jeu }, parties: { vue } } = this.presence
    this.vol.style.setProperty('--reste', vue.vol.toFixed(3))
    this.depuisPlein = vue.vol < 1 ? 0 : this.depuisPlein + dt
    this.poser(this.vol, this.depuisPlein < AU_REVOIR ? { x: vue.x - Math.cos(lacet) * A_COTE, y: vue.y + POITRINE, z: vue.z + Math.sin(lacet) * A_COTE } : null)
    // En route vers un toit, la marque y reste.
    const cible = jeu.pouvoirs.atterrissage ?? (jeu.tient ? null : viser(jeu))
    this.marque.classList.toggle('prise', jeu.pouvoirs.atterrissage !== null)
    this.poser(this.marque, cible && cible.bord)
  }

  private poser(element: HTMLElement, ou: { x: number; y: number; z: number } | null): void {
    const place = ou && this.presence.outils.camera.situer(ou.x, ou.y, ou.z)
    element.classList.toggle('visible', place !== null)
    if (place) element.style.translate = `${(place.x * innerWidth).toFixed(1)}px ${(place.y * innerHeight).toFixed(1)}px`
  }
}
