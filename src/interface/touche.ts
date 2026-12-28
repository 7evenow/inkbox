import * as THREE from 'three'
import type { EnMain } from '../commandes/commandes'
import type { AFaire } from '../simulation/pouvoirs'
import { creer } from './elements'

/** Les boutons de droite d'une manette, à leur numéro, sur chacune des deux marques. */
const PLAYSTATION = ['✕', '○', '□', '△']
const XBOX = ['A', 'B', 'X', 'Y']

/** La petite touche au-dessus de ce sur quoi on peut agir : celle de l'appareil qu'il a en main. */
export class ToucheAFaire {
  private readonly marque = creer('b')
  private readonly cri = creer('i')
  private readonly racine = creer('div', { id: 'a-presser', 'aria-hidden': 'true' }, creer('span'), this.marque, this.cri)

  constructor(page: HTMLElement) {
    page.after(this.racine)
  }

  montrer(quoi: AFaire | null, oeil: THREE.PerspectiveCamera, enMain: EnMain): void {
    const p = quoi && OU.set(quoi.x, quoi.y, quoi.z).project(oeil)
    const urgent = quoi?.reste !== undefined
    // Pressante, elle reste à l'écran même quand sa cible en sort.
    const visible = p !== null && enMain !== 'doigts' && (urgent || (p.z < 1 && Math.abs(p.x) < 0.97 && Math.abs(p.y) < 0.95))
    this.racine.classList.toggle('visible', visible)
    this.racine.classList.toggle('urgent', urgent)
    this.racine.classList.toggle('attend', quoi?.cri === 'ATTENTION')
    if (!visible) return
    if (urgent) {
      if (p.z >= 1) p.set(-p.x, -0.6, 0)
      p.x = Math.min(0.82, Math.max(-0.82, p.x))
      p.y = Math.min(0.55, Math.max(-0.7, p.y))
      this.racine.style.setProperty('--reste', Math.max(0, quoi!.reste!).toFixed(3))
      if (this.cri.textContent !== quoi!.cri) this.cri.textContent = quoi!.cri ?? ''
    }
    this.racine.style.left = `${(50 + p.x * 50).toFixed(2)}%`
    this.racine.style.top = `${(50 - p.y * 50).toFixed(2)}%`
    this.racine.dataset.enMain = enMain
    const texte = enMain === 'clavier' ? quoi!.clavier : (enMain === 'playstation' ? PLAYSTATION : XBOX)[quoi!.manette]!
    if (this.marque.textContent !== texte) this.marque.textContent = texte
  }
}
const OU = new THREE.Vector3()
