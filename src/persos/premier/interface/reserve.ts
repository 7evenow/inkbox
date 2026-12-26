import { creer } from '../../../interface/elements'

/** Une goutte dans un carré de 24 sur 28 : son contour, et son reflet. */
const CONTOUR = 'M12 2.5C12 2.5 3.5 12.6 3.5 17.6a8.5 8.5 0 0 0 17 0C20.5 12.6 12 2.5 12 2.5Z'
const REFLET = 'M8.4 17.2a3.9 3.9 0 0 0 2.4 4'
/** Pleine, elle reste encore ce temps-là : on voit la dernière goutte arriver. En secondes. */
const AU_REVOIR = 0.6

/** Sa réserve d'encre, en gouttes, juste à côté de lui. Pleine, elle se cache : il n'y a rien à surveiller. */
export class Reserve {
  private readonly racine = creer('div', { id: 'reserve', 'aria-hidden': 'true' })
  private readonly gouttes: SVGSVGElement[] = []
  private pleines = 0
  private depuisPlein = Infinity

  constructor(hud: HTMLElement) {
    hud.append(this.racine)
  }

  /** `ou` : sa place dans la page, en pixels, ou null si elle ne se voit pas. */
  montrer(pleines: number, total: number, ou: { x: number; y: number } | null, dt: number): void {
    while (this.gouttes.length < total) this.gouttes.push(this.racine.appendChild(dessinerUneGoutte()))
    while (this.gouttes.length > total) this.gouttes.pop()!.remove()
    if (pleines !== this.pleines) {
      // Elles se vident par le haut, et se remplissent par le bas.
      this.gouttes.forEach((goutte, i) => {
        const pleine = i >= total - pleines
        if (goutte.classList.toggle('pleine', pleine) !== i >= total - this.pleines) sauter(goutte, pleine)
      })
      this.pleines = pleines
    }
    this.depuisPlein = pleines < total ? 0 : this.depuisPlein + dt
    const visible = ou !== null && this.depuisPlein < AU_REVOIR
    this.racine.classList.toggle('visible', visible)
    if (visible) this.racine.style.transform = `translate(${ou.x.toFixed(1)}px, ${ou.y.toFixed(1)}px) translateY(-50%)`
  }

  /** Il demande un dash et n'a plus d'encre : elle dit non. */
  refuser(): void {
    for (const goutte of this.gouttes) {
      goutte.animate(
        [0, -5, 5, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)`, color: 'var(--corail)' })),
        { duration: 260 },
      )
    }
  }
}

function sauter(goutte: SVGSVGElement, pleine: boolean): void {
  const tailles = pleine ? [0.4, 1.7, 0.9, 1] : [1.5, 0.7, 1]
  goutte.animate(
    tailles.map((taille) => ({ transform: `scale(${taille})` })),
    { duration: pleine ? 320 : 220, easing: 'ease-out' },
  )
}

function dessinerUneGoutte(): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 24 28')
  for (const [classe, trace] of [['halo', CONTOUR], ['corps', CONTOUR], ['reflet', REFLET]] as const) {
    const ligne = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    ligne.setAttribute('class', classe)
    ligne.setAttribute('d', trace)
    svg.append(ligne)
  }
  return svg
}
