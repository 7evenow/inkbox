import { creer } from '../../../interface/elements'

/** Le rayon de l'anneau autour de la marque, en pixels : d'autant plus large qu'il lui reste du temps avant d'arriver. */
const RAYON = 18
const PAR_SECONDE = 110
const LARGE_MAX = 64

/** La marque du fouet : elle montre le bord qu'il attraperait, puis quand presser Espace pour en repartir. */
export class Visee {
  private readonly losange = creer('i')
  private readonly anneau = creer('b')
  private readonly racine = creer('div', { class: 'visee', 'aria-hidden': 'true' }, this.losange, this.anneau)

  constructor(hud: HTMLElement) {
    hud.append(this.racine)
  }

  /**
   * `ou` : sa place dans la page, en pixels, ou null si elle ne se voit pas.
   * `reste` : le temps avant d'arriver sur le bord, ou null s'il n'est pas parti. `avant` : à partir de quand Espace compte.
   * `charge` : de 0 à 1, combien il tend son fouet. L'anneau s'ouvre, puis se referme pendant le vol.
   * `retenu` : Espace est déjà tombé, il se ferme d'un coup et se remplit.
   * `reforme` : de 0 à 1, son fouet se reforme. Le losange est vide, et se remplit : plein, il peut repartir.
   */
  montrer(ou: { x: number; y: number } | null, reste: number | null, avant: number, charge: number, retenu: boolean, reforme: number): void {
    const { classList, style } = this.racine
    if (reforme === 1 && classList.contains('reforme') && ou) this.losange.animate([1, 1.6, 1].map((scale) => ({ scale })), { duration: 200, easing: 'ease-out' })
    classList.toggle('reforme', reforme < 1)
    this.losange.style.setProperty('--plein', reforme.toFixed(2))
    classList.toggle('visible', ou !== null)
    classList.toggle('file', reste !== null || charge > 0)
    classList.toggle('maintenant', reste !== null && reste < avant)
    classList.toggle('retenu', retenu)
    if (ou) style.transform = `translate(${ou.x.toFixed(1)}px, ${ou.y.toFixed(1)}px)`
    const rayon = retenu ? RAYON : reste !== null ? RAYON + reste * PAR_SECONDE : RAYON + (LARGE_MAX - RAYON) * charge
    this.anneau.style.inset = `${-Math.min(LARGE_MAX, rayon).toFixed(1)}px`
  }

  /** Son fouet n'est pas encore reformé : elle dit non. */
  refuser(): void {
    this.racine.animate([0, -6, 6, -4, 3, 0].map((x) => ({ translate: `${x}px` })), { duration: 260 })
  }

  /** Il est reparti au bon moment : elle éclate là où elle était, pendant que la vraie passe au bord suivant. */
  eclater(): void {
    const copie = this.racine.cloneNode(true) as HTMLElement
    copie.classList.add('visible', 'file', 'maintenant')
    this.racine.after(copie)
    const eclat = copie.animate([{ scale: 1, opacity: 1 }, { scale: 4, opacity: 0 }], { duration: 280, easing: 'ease-out' })
    eclat.onfinish = () => copie.remove()
  }
}
