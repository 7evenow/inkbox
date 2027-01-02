import type * as THREE from 'three'
import { creer } from './elements'
import { type Point, viser } from './repere'

/** `viser` se place déjà au-dessus de ce qu'il montre : ceci l'amène au-dessus d'une tête, en mètres. */
const SUR_LA_TETE = 0.85

/** Une petite pointe sur celui qu'une touche irait rejoindre. Hors de l'image, elle se range au bord et se tourne vers lui. */
export class MarqueDeCible {
  private readonly pointe = creer('i')
  private readonly racine = creer('div', { id: 'cible', 'aria-hidden': 'true' }, this.pointe)

  constructor(page: HTMLElement) {
    page.after(this.racine)
  }

  montrer(lui: Point | null, oeil: THREE.PerspectiveCamera): void {
    this.racine.classList.toggle('visible', lui !== null)
    if (!lui) return
    const { x, y, vers } = viser({ x: lui.x, y: lui.y + SUR_LA_TETE, z: lui.z }, oeil)
    this.racine.style.left = `${(50 + x * 50).toFixed(2)}%`
    this.racine.style.top = `${(50 - y * 50).toFixed(2)}%`
    this.pointe.style.rotate = vers === null ? '' : `${(vers + Math.PI).toFixed(3)}rad`
  }
}
