import { PLEINE, type Vie } from '../simulation/vie'
import { creer } from './elements'

/** Pleine, elle reste encore ce temps-là, puis s'efface, en secondes. */
const AU_REVOIR = 1.5
/** Ce qu'il vient de perdre reste un instant, puis fond à cette vitesse, en part de la barre par seconde. */
const [ATTEND, FOND] = [0.45, 0.9]
/** Sous cette part, elle s'affole. */
const BAS = 0.3

/** La vie du perso, le même dessin pour tous : une petite barre en haut à gauche. Pleine, elle se cache. À terre, l'image s'éteint. */
export class BarreDeVie {
  private readonly reste = creer('i')
  private readonly perdu = creer('u')
  private readonly racine = creer('div', { id: 'vie', 'aria-hidden': 'true' }, this.perdu, this.reste)
  private readonly nuit = creer('div', { id: 'a-terre', 'aria-hidden': 'true' })
  private part = 1
  private trace = 1
  private depuisPlein = Infinity

  /** Elle va autour de `page`, que chaque perso garde pour son HUD. */
  constructor(page: HTMLElement) {
    page.before(this.racine)
    page.after(this.nuit)
  }

  /** À chaque image. `dt` : le temps du joueur, en secondes. */
  montrer({ points, depuis, aTerre }: Vie, dt: number): void {
    const part = points / PLEINE
    if (part < this.part - 0.02) this.racine.animate([0, -5, 5, -3, 2, 0].map((x) => ({ translate: `${x}px` })), { duration: 240 })
    this.part = part
    if (depuis > ATTEND) this.trace -= FOND * dt
    this.trace = Math.max(part, this.trace)
    this.depuisPlein = part < 1 ? 0 : this.depuisPlein + dt
    const visible = this.depuisPlein < AU_REVOIR
    this.racine.classList.toggle('visible', visible)
    this.racine.classList.toggle('basse', part < BAS)
    if (visible) {
      this.reste.style.transform = `scaleX(${part.toFixed(3)})`
      this.perdu.style.transform = `scaleX(${this.trace.toFixed(3)})`
    }
    this.nuit.classList.toggle('tombee', aTerre !== null)
  }
}
