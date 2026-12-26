import * as THREE from 'three'
import { creer } from './elements'

/** Assez près, il le voit tout seul : le point s'en va. Il ne revient que s'il s'en éloigne pour de bon. En mètres. */
const [ARRIVE, REPART] = [17, 26]
/** Hors de l'image, il se range à cette part du bord, en largeur et en hauteur. */
const BORD = [0.93, 0.84] as const
/** Il se pose à cette hauteur au-dessus de ce qu'il montre, en mètres. */
const AU_DESSUS = 1.3

export interface Point {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** Où il va sur l'image, de -1 à 1, et vers où il pointe s'il est au bord, en radians. Null : ce qu'il montre est dans l'image. */
export function viser(la: Point, oeil: THREE.PerspectiveCamera): { x: number; y: number; vers: number | null } {
  const p = LA.set(la.x, la.y + AU_DESSUS, la.z).applyMatrix4(oeil.matrixWorldInverse)
  const devant = -p.z
  const [m0, m5, m8, m9] = [oeil.projectionMatrix.elements[0]!, oeil.projectionMatrix.elements[5]!, oeil.projectionMatrix.elements[8]!, oeil.projectionMatrix.elements[9]!]
  let [x, y] = [p.x * m0 + p.z * m8, p.y * m5 + p.z * m9]
  if (devant > 0.1 && Math.abs(x / devant) < BORD[0] && Math.abs(y / devant) < BORD[1]) return { x: x / devant, y: y / devant, vers: null }
  // Derrière lui, il passe par le bas de l'image.
  if (devant < 0) y += devant * 0.8
  if (Math.abs(x) + Math.abs(y) < 1e-3) y = -1
  const part = Math.min(BORD[0] / Math.max(1e-6, Math.abs(x)), BORD[1] / Math.max(1e-6, Math.abs(y)))
  return { x: x * part, y: y * part, vers: Math.atan2(x * oeil.aspect, y) }
}
const LA = new THREE.Vector3()

/** Un point rouge qui dit où est ce qui se passe dans la rue, et à combien. Rien ne se passe, ou il y est : il n'y en a pas. */
export class Repere {
  private readonly fleche = creer('i')
  private readonly loin = creer('span')
  private readonly racine = creer('div', { id: 'repere', 'aria-hidden': 'true' }, this.fleche, creer('b'), this.loin)
  /** Il y est arrivé. */
  private arrive = false

  constructor(page: HTMLElement) {
    page.after(this.racine)
  }

  montrer(la: Point | null, oeil: THREE.PerspectiveCamera, lui: Point): void {
    const loin = la ? Math.hypot(la.x - lui.x, la.y - lui.y, la.z - lui.z) : 0
    this.arrive = la !== null && loin < (this.arrive ? REPART : ARRIVE)
    const visible = la !== null && !this.arrive
    this.racine.classList.toggle('visible', visible)
    if (!visible) return
    const { x, y, vers } = viser(la, oeil)
    this.racine.style.left = `${(50 + x * 50).toFixed(2)}%`
    this.racine.style.top = `${(50 - y * 50).toFixed(2)}%`
    this.racine.classList.toggle('au-bord', vers !== null)
    if (vers !== null) this.fleche.style.rotate = `${vers.toFixed(3)}rad`
    const texte = `${Math.round(loin)} m`
    if (this.loin.textContent !== texte) this.loin.textContent = texte
  }
}
