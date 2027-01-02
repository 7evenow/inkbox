import './hud.css'
import { melanger } from '../../../commun/maths'
import { creer } from '../../../interface/elements'
import type { Hud } from '../../../interface/hud'
import type { PresenceDuDeuxieme } from '../affichage/presence'
import type { Evenement } from '../simulation/evenements'
import { Meche } from './meche'

/** Là où flotte sa jauge de vol, en mètres : à côté d'elle, et au-dessus de ses pieds. */
const [A_COTE, POITRINE] = [0.62, 1.15]
/** Une fois rendue, elle reste encore ce temps-là, en secondes. */
const AU_REVOIR = 0.6
/** L'anneau autour de la marque, en pixels. Large, il commence à se refermer quand la fenêtre du renvoi s'ouvre, et finit au bord : de près comme de loin, il dit la même chose. */
const [ANNEAU, LARGE] = [20, 70]

type Ou = { x: number; y: number; z: number } | null

/** Son HUD : la marque du bord où l'enverrait sa propulsion, puis quand sauter pour en repartir, ce qu'il lui reste en l'air, et la mèche de ses coups de grâce. */
export class HudDuDeuxieme implements Hud {
  private readonly anneau = creer('b')
  private readonly marque = creer('div', { id: 'viser', 'aria-hidden': 'true' }, creer('i'), this.anneau)
  private readonly vol = creer('i')
  private readonly avance = creer('div', { id: 'avance' })
  private readonly reserve = creer('div', { id: 'en-l-air', 'aria-hidden': 'true' }, this.avance, this.vol)
  private readonly meche: Meche
  private depuisPlein = Infinity

  constructor(
    private readonly presence: PresenceDuDeuxieme,
    racine: HTMLElement,
  ) {
    racine.append(this.reserve, this.marque)
    this.meche = new Meche(racine)
  }

  reagir({ nom }: Evenement): void {
    if (nom === 'finisher prêt') this.meche.annoncer()
    if (nom === 'finisher refusé') this.meche.refuser()
    if (nom !== 'rien à exploser') return
    this.depuisPlein = 0
    for (const element of [this.marque, this.reserve]) element.animate([0, -6, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 260 })
  }

  montrer(dt: number): void {
    const { outils: { camera: { lacet }, jeu }, parties: { vue } } = this.presence
    this.meche.montrer(jeu.pouvoirs.combat.jauge.part, dt)
    const { nombre } = jeu.pouvoirs.reglages.propulsion
    this.vol.style.setProperty('--reste', vue.vol.toFixed(3))
    if (this.avance.childElementCount !== nombre) this.avance.replaceChildren(...Array.from({ length: nombre }, () => creer('i')))
    Array.from(this.avance.children).forEach((eclat, i) => eclat.classList.toggle('pret', i < vue.boosts))
    this.depuisPlein = vue.vol < 1 || vue.boosts < nombre ? 0 : this.depuisPlein + dt
    this.poser(this.reserve, this.depuisPlein < AU_REVOIR ? { x: vue.x - Math.cos(lacet) * A_COTE, y: vue.y + POITRINE, z: vue.z + Math.sin(lacet) * A_COTE } : null)

    const { classList, style } = this.marque
    const { avantLeRenvoi, retenu } = vue
    style.setProperty('--plein', vue.recharge.toFixed(2))
    classList.toggle('file', avantLeRenvoi !== null)
    classList.toggle('maintenant', avantLeRenvoi !== null && avantLeRenvoi < 1)
    classList.toggle('retenu', retenu)
    this.anneau.style.inset = `${-(retenu ? ANNEAU : melanger(ANNEAU, LARGE, Math.min(1, avantLeRenvoi ?? 0))).toFixed(1)}px`
    this.poser(this.marque, vue.vise)
  }

  private poser(element: HTMLElement, ou: Ou): void {
    const place = ou && this.presence.outils.camera.situer(ou.x, ou.y, ou.z)
    element.classList.toggle('visible', place !== null)
    if (place) element.style.translate = `${(place.x * innerWidth).toFixed(1)}px ${(place.y * innerHeight).toFixed(1)}px`
  }
}
