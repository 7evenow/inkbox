import { trouver } from '../../../interface/elements'

/** Le combat fini, elle reste encore ce temps-là, puis s'efface. Pleine, elle reste. En secondes. */
const S_EFFACE = 6

/** Sa barre de finisher, en haut à gauche. Pleine, elle dit quoi presser. */
export class Barre {
  private readonly racine = trouver('#finisher')
  private readonly encre = trouver('#finisher i')
  private part = 0
  private depuis = Infinity

  constructor() {
    addEventListener('gamepadconnected', () => this.racine.classList.add('a-la-manette'))
  }

  /** `part` : de 0 à 1. */
  montrer(part: number, dt: number): void {
    this.depuis += dt
    if (part !== this.part) {
      this.part = part
      this.depuis = 0
      this.encre.style.transform = `scaleX(${part.toFixed(3)})`
      this.racine.classList.toggle('pleine', part >= 1)
    }
    this.racine.classList.toggle('visible', part >= 1 || (part > 0 && this.depuis < S_EFFACE))
  }

  /** Elle vient de se remplir. */
  annoncer(): void {
    this.racine.animate([1, 1.16, 0.97, 1].map((taille) => ({ scale: String(taille) })), { duration: 340, easing: 'ease-out' })
  }

  /** Il en demande un, et il ne peut pas : elle dit non. */
  refuser(): void {
    if (this.part === 0) return
    this.depuis = 0
    this.racine.animate([0, -6, 6, -4, 3, 0].map((x) => ({ translate: `${x}px` })), { duration: 260 })
  }
}
