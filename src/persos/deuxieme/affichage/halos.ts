import * as THREE from 'three'
import { type Loge, ORDRE } from '../../../affichage/loge'
import COULEURS from './nuanceurs/halo.frag.glsl?raw'
import SOMMETS from './nuanceurs/halo.vert.glsl?raw'
import { SANS_TRAIT, Volee } from './volee'

const PLACES = 48
/** Pour chacun : où il est, sa naissance, sa durée et son rayon, et sa couleur. */
const CHAMPS = { ou: 3, vie: 3, teinte: 3 } as const
/**
 * Sa lumière s'ajoute à ce qui est derrière, sans toucher à l'alpha : celui-ci dit ce qui brille tout seul,
 * et le changer assombrirait la nuit une surface qu'un feu éclaire.
 */
const AJOUTE = { ordre: ORDRE.lueur, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const

/** Le halo de ses éclats et de ses explosions : un rond de lumière de leur couleur, qui teinte ce qu'il y a autour. */
export class Halos {
  private readonly volee: Volee

  constructor(loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [COULEURS], encre: [SANS_TRAIT] }, {}, {}, AJOUTE)
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `rayon` en mètres, `duree` et `retard` en secondes, `teinte` de 0 à 1 : sa force est dedans. */
  rayonner(ou: THREE.Vector3, rayon: number, duree: number, teinte: readonly [number, number, number], retard = 0): void {
    const debut = this.volee.temps + retard
    this.volee.naitre(debut + duree, ou.toArray(), [debut, duree, rayon], teinte)
  }
}
