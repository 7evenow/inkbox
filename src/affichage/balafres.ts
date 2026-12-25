import * as THREE from 'three'
import type { NomDeCoup } from '../simulation/combat/coups'
import { materiau } from './materiau'
import BALAFRE from './nuanceurs/balafre.glsl?raw'
import COULEURS from './nuanceurs/balafre.frag.glsl?raw'
import ENCRE_DE_BALAFRE from './nuanceurs/balafre-encre.frag.glsl?raw'
import SOMMETS from './nuanceurs/balafre.vert.glsl?raw'
import ENCRE from './nuanceurs/encre.glsl?raw'
import type { Rendu } from './rendu'

/** Autant à la fois : les hachures se croisent sur celui qui les prend. */
const NOMBRE = 8
/** L'angle de chaque coupure d'un coup de lame, vu de derrière lui, en degrés : 0 à plat, + quand elle monte vers sa droite. */
const ANGLES: Partial<Record<NomDeCoup, readonly number[]>> = {
  'Lame taille': [-14],
  'Lame revers': [204],
  'Lame estoc': [90],
  'Lame remonte': [100],
  'Lame vrille': [172],
  'Lame hachure': [-128, 128, -140, 140, 180],
  'Lame ruee': [90],
  'Lame fendoir': [-92],
  'Lame eclair': [4, -32],
  'Lame moisson': [180],
  'Lame guillotine': [-90],
  'Lame croissant': [14],
  'Lame geyser': [94],
  'Lame air taille': [52],
  'Lame air vrille': [-8],
  'Lame air roue': [-96, -84],
  'Lame plongeon': [-90],
  'Riposte croissant': [92],
  'Riposte cercle': [178],
  'Final embroche': [90, 80, -100],
  'Final lune': [92],
  'Final iai': [178],
}
/** La moitié de la longueur et de la largeur d'une coupure, en mètres, et le temps qu'elle reste, en secondes : petite, grande, et celle de l'éclair. */
const [PETITE, GRANDE, IMMENSE] = [
  { long: 0.85, large: 0.13, duree: 0.2 },
  { long: 1.35, large: 0.2, duree: 0.26 },
  { long: 2.7, large: 0.2, duree: 0.42 },
] as const

/** Une coupure. Elle vit au temps de la page : on la voit pendant que le jeu retient son souffle. */
class Balafre {
  private readonly forme = new THREE.BufferGeometry()
  private readonly uniformes = {
    uOu: { value: new THREE.Vector3() },
    uSens: { value: new THREE.Vector2(1, 0) },
    uTaille: { value: new THREE.Vector2(1, 0.1) },
    uAge: { value: 0 },
  }
  private duree = 0

  constructor(rendu: Rendu) {
    this.forme.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    this.forme.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
    this.forme.setIndex([0, 1, 2, 0, 2, 3])
    this.effacer()
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({
      aplats: materiau(SOMMETS, [BALAFRE, COULEURS], this.uniformes, options),
      encre: materiau(SOMMETS, [ENCRE, BALAFRE, ENCRE_DE_BALAFRE], this.uniformes, options),
    })(this.forme)
  }

  effacer(): void {
    this.duree = 0
    this.forme.setDrawRange(0, 0)
  }

  tracer(ou: THREE.Vector3, angle: number, { long, large, duree }: typeof PETITE | typeof GRANDE | typeof IMMENSE): void {
    const { uOu, uSens, uTaille, uAge } = this.uniformes
    uOu.value.copy(ou)
    uSens.value.set(Math.cos(angle), Math.sin(angle))
    uTaille.value.set(long, large)
    uAge.value = 0
    this.duree = duree
    this.forme.setDrawRange(0, 6)
  }

  avancer(dt: number): void {
    if (this.duree === 0) return
    this.uniformes.uAge.value += dt / this.duree
    if (this.uniformes.uAge.value >= 1) this.effacer()
  }
}

/** Les coupures de sa lame, tracées sur ceux qu'elle touche. */
export class Balafres {
  private readonly toutes: readonly Balafre[]
  private prochaine = 0

  constructor(rendu: Rendu) {
    this.toutes = Array.from({ length: NOMBRE }, () => new Balafre(rendu))
  }

  effacer(): void {
    for (const balafre of this.toutes) balafre.effacer()
  }

  /** `rang` : la combientième coupure de ce coup. `deFace` : on le voit de devant, sa gauche est à droite de l'image. Faux si ce n'est pas un coup de lame. */
  tracer(ou: THREE.Vector3, coup: NomDeCoup, rang: number, fort: boolean, deFace: boolean): boolean {
    const angles = ANGLES[coup]
    if (!angles) return false
    const angle = THREE.MathUtils.degToRad(angles[Math.min(rang, angles.length - 1)]!)
    this.toutes[this.prochaine]!.tracer(ou, deFace ? Math.PI - angle : angle, coup === 'Lame eclair' || coup === 'Final iai' ? IMMENSE : fort ? GRANDE : PETITE)
    this.prochaine = (this.prochaine + 1) % NOMBRE
    return true
  }

  avancer(dt: number): void {
    for (const balafre of this.toutes) balafre.avancer(dt)
  }
}
