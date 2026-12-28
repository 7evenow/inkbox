import * as THREE from 'three'
import type { Loge } from '../affichage/loge'
import type { Mouvements } from '../affichage/moule'
import type { AFaire } from '../simulation/pouvoirs'
import { Acteur, type Role } from './acteur'
import { RENDEZ } from './balade'
import { ANIMATIONS } from './cinematique'

/** Assez près pour lui parler, et assez près pour qu'il tourne la tête, en mètres. */
const [PARLER, REMARQUER] = [2.6, 7]
/** La touche à presser : triangle ou Y à la manette, F au clavier. */
export const TOUCHE = { manette: 3, clavier: 'KeyF' } as const

/** Celui qui attend au bout du pont, tant que la scène ne se joue pas. */
export class RendezVous {
  private readonly acteur: Acteur
  private readonly yeux = new THREE.Vector3()
  private temps = 0
  private neuf = true
  /** Le perso joué est celui qu'il attend. */
  present = false
  /** En ce moment, on peut lui parler. */
  proche = false

  constructor(loge: Loge, role: Role, gestes: Mouvements) {
    this.acteur = new Acteur(loge, role, gestes, ANIMATIONS, true)
    this.acteur.figurant.corps.place.position.set(RENDEZ.x, RENDEZ.y, RENDEZ.z)
    this.acteur.figurant.corps.place.rotation.y = RENDEZ.cap
    this.acteur.visible = false
  }

  cacher(): void {
    this.acteur.visible = false
    this.proche = false
  }

  /** `lui` : où est le perso joué. `oeil` : d'où on regarde, pour ne rien calculer de loin. */
  avancer(lui: { x: number; y: number; z: number; auSol: boolean }, oeil: THREE.Vector3, dt: number): void {
    const loin = Math.hypot(oeil.x - RENDEZ.x, oeil.z - RENDEZ.z)
    const visible = this.present && loin < 90
    if (visible !== this.acteur.visible) {
      this.acteur.visible = visible
      this.neuf = true
    }
    const distance = Math.hypot(lui.x - RENDEZ.x, lui.z - RENDEZ.z)
    this.proche = this.present && lui.auSol && distance < PARLER && Math.abs(lui.y - RENDEZ.y) < 1.2
    if (!visible) return
    this.temps += dt
    const { duree } = this.acteur.allure('Cine attend')
    const regarde = distance < REMARQUER ? { point: this.yeux.set(lui.x, lui.y + 1.35, lui.z), part: 1 } : null
    this.acteur.jouer({ anim: 'Cine attend', place: (this.temps / duree) % 1, fondu: this.neuf ? 0 : 0.3 }, null, regarde, this.neuf ? 0 : dt, RENDEZ.y)
    this.neuf = false
  }

  /** La touche à montrer au-dessus de sa tête, quand on peut lui parler. */
  get aPresser(): AFaire | null {
    return this.proche ? { x: RENDEZ.x, y: RENDEZ.y + 2.05, z: RENDEZ.z, manette: TOUCHE.manette, clavier: 'F' } : null
  }
}
