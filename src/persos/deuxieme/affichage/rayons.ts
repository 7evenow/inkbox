import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import ARC_EN_CIEL from './nuanceurs/arc-en-ciel.glsl?raw'
import COULEURS from './nuanceurs/rayon.frag.glsl?raw'
import SOMMETS from './nuanceurs/rayon.vert.glsl?raw'
import { SANS_TRAIT, Volee } from './volee'

/** Autant vivent à la fois. */
const PLACES = 80
/** Pour chacun : d'où il part, jusqu'où il va, et sa vie. */
const CHAMPS = { depart: 3, lancee: 3, vie: 4 } as const

/** Les traits qui filent autour d'elle quand elle va très vite. */
export class Rayons {
  private readonly volee: Volee

  constructor(loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [ARC_EN_CIEL, COULEURS], encre: [SANS_TRAIT] })
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `sens` : jusqu'où il va, depuis `ou`. `epais` : en mètres. `teinte` : sa place dans l'arc-en-ciel, de 0 à 1. Sans rien, de feu. */
  naitre(ou: THREE.Vector3, sens: THREE.Vector3, duree: number, epais: number, teinte = -1): void {
    const { temps } = this.volee
    this.volee.naitre(temps + duree, ou.toArray(), sens.toArray(), [temps, duree, epais, teinte])
  }
}
