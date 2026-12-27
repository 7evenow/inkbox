import { creer } from '../../../interface/elements'

/** Le combat fini, elle reste encore ce temps-là, puis s'efface. Au bout, elle reste allumée. En secondes. */
const S_EFFACE = 6

/** Sa jauge de coup de grâce, en haut à gauche : une mèche qui brûle jusqu'à son étoile. L'étoile s'allume, et dit quoi presser. */
export class Meche {
  private readonly racine = creer('div', { id: 'meche', 'aria-hidden': 'true' }, creer('b', {}, creer('i'), creer('em')), creer('u'), creer('span', { class: 'touche' }, 'G'), creer('span', { class: 'boutons' }, '△ + ○'))
  private part = 0
  private depuis = Infinity

  constructor(hud: HTMLElement) {
    hud.append(this.racine)
  }

  /** `part` : ce qui a brûlé, de 0 à 1. */
  montrer(part: number, dt: number): void {
    this.depuis += dt
    const { classList, style } = this.racine
    if (part !== this.part) {
      this.part = part
      this.depuis = 0
      style.setProperty('--part', part.toFixed(3))
      classList.toggle('au-bout', part >= 1)
    }
    classList.toggle('visible', part >= 1 || (part > 0 && this.depuis < S_EFFACE))
  }

  /** La flamme vient d'atteindre l'étoile. */
  annoncer(): void {
    this.racine.animate([1, 1.2, 0.96, 1].map((taille) => ({ scale: String(taille) })), { duration: 340, easing: 'ease-out' })
  }

  /** Elle en demande un, et elle ne peut pas : la mèche dit non. */
  refuser(): void {
    if (this.part === 0) return
    this.depuis = 0
    this.racine.animate([0, -6, 6, -4, 3, 0].map((x) => ({ translate: `${x}px` })), { duration: 260 })
  }
}
