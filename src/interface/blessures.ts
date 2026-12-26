import { hasard } from '../commun/maths'
import { PLEINE, type Vie } from '../simulation/vie'
import { creer } from './elements'

/** Le trou dans l'encre, dans un carré de 100 : ses points, son rayon, et de combien son bord ondule. */
const [POINTS, RAYON, ONDULE] = [60, 56, 8]
/** Des gouttes l'ont précédée. */
const GOUTTES = 16
/** Au-dessus de cette part de sa vie, on ne voit rien. Sans vie, l'encre est entrée de tout son chemin. */
const INTACT = 0.98
/** L'encre arrive d'un coup, et se retire doucement. Par seconde. */
const [ENTRE, SORT] = [18, 5]
/** Grossie de tant, elle est hors de l'écran. */
const DEHORS = 0.46

/** Ce qui lui reste, sans jauge : plus il est touché, plus l'encre mange les bords de l'image. À terre, elle la couvre. */
export class Blessures {
  private readonly bords = creer('div', { id: 'blessures', 'aria-hidden': 'true' })
  private readonly nuit = creer('div', { id: 'a-terre', 'aria-hidden': 'true' })
  private part = 0

  constructor(page: HTMLElement) {
    this.bords.append(dessiner())
    // Sous le HUD, dont chaque perso garde la page pour lui.
    page.before(this.bords)
    page.after(this.nuit)
  }

  /** À chaque image. `dt` : le temps du joueur, en secondes. */
  montrer({ points, aTerre }: Vie, dt: number): void {
    const reste = points / PLEINE
    const but = reste > INTACT ? 0 : 1 - reste
    this.part += (but - this.part) * (1 - Math.exp(-(but > this.part ? ENTRE : SORT) * dt))
    const visible = this.part > 0.01
    this.bords.classList.toggle('visible', visible)
    if (visible) this.bords.style.transform = `scale(${(1 + DEHORS * (1 - this.part) ** 1.4).toFixed(3)})`
    this.nuit.classList.toggle('tombee', aTerre !== null)
  }
}

/** Tout est noir, sauf un trou au bord irrégulier. */
function dessiner(): SVGSVGElement {
  const tirage = hasard(7)
  const bord = Array.from({ length: POINTS }, (_, n) => {
    const angle = (n / POINTS) * Math.PI * 2
    // Une coulure sur trois avance bien plus que les autres.
    const rayon = RAYON + ONDULE * (tirage() - 0.5) - (n % 3 === 0 ? ONDULE * tirage() : 0)
    return [50 + Math.cos(angle) * rayon, 50 + Math.sin(angle) * rayon] as const
  })
  const milieu = (n: number): string => {
    const [[ax, ay], [bx, by]] = [bord[n % POINTS]!, bord[(n + 1) % POINTS]!]
    return `${((ax + bx) / 2).toFixed(2)} ${((ay + by) / 2).toFixed(2)}`
  }
  const trou = bord.map((_, n) => `Q${bord[(n + 1) % POINTS]!.map((v) => v.toFixed(2)).join(' ')} ${milieu(n + 1)}`)
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none')
  const gouttes = Array.from({ length: GOUTTES }, () => {
    const [angle, loin, taille] = [tirage() * Math.PI * 2, RAYON - ONDULE * (0.7 + tirage()), 0.3 + 0.9 * tirage() ** 2]
    // L'écran est plus large que haut : elles sont plus étroites, pour rester rondes.
    return `M${(50 + Math.cos(angle) * loin).toFixed(2)} ${(50 + Math.sin(angle) * loin).toFixed(2)}a${(taille * 0.56).toFixed(2)} ${taille.toFixed(2)} 0 1 0 .02 0Z`
  })
  for (const trace of [`M-20 -20H120V120H-20ZM${milieu(0)}${trou.join('')}Z`, gouttes.join('')]) {
    const encre = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    encre.setAttribute('fill-rule', 'evenodd')
    encre.setAttribute('d', trace)
    svg.append(encre)
  }
  return svg
}
