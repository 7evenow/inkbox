import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { borner, hasard, melanger, palier } from '../../../commun/maths'
import type { Evenement } from '../simulation/evenements'
import COULEURS from './nuanceurs/souffle.frag.glsl?raw'
import SOMMETS from './nuanceurs/souffle.vert.glsl?raw'
import { AJOUTE } from './halos'
import { SANS_TRAIT, Volee } from './volee'

const PLACES = 8
/** Pour chacun : où il est, et sa part de hasard ; sa naissance, sa durée, son rayon et son poids ; et où va le coup. */
const CHAMPS = { ou: 4, vie: 4, sens: 3 } as const
/** Du coup le plus léger au plus lourd : jusqu'où vont ses traits, en mètres, le temps qu'ils restent, en secondes, et le rayon de l'air qu'il pousse. */
const [RAYON, DURE, ONDE] = [[0.95, 2], [0.1, 0.18], [0.8, 1.9]] as const
/** L'air se tord pendant ce temps-là, en secondes. */
const SE_TORD = 0.24
/** Un gros coup assombrit la ville autour d'eux, un instant : de tant, et pendant ce temps-là, en secondes. */
const [SOMBRE, S_ECLAIRCIT] = [0.55, 0.22]
/** Ses coups commencent à ce poids. */
const LEGER = 0.45

/** Le souffle d'un coup de son nouveau combo : des traits qui partent de l'impact bien au-delà de son corps. Vue de dos, il la dessine en silhouette au lieu d'être caché par elle. */
export class Souffle {
  private readonly volee: Volee
  private readonly tirage = hasard(29)
  private readonly ondes: { x: number; y: number; z: number; poids: number; force: number; grand: boolean; age: number }[] = []

  constructor(private readonly loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [COULEURS], encre: [SANS_TRAIT] }, {}, {}, AJOUTE)
  }

  /** `force` : 1 au départ. */
  reagir(evenement: Evenement, force: number): void {
    if (evenement.nom === 'retour') {
      this.volee.vider()
      this.ondes.length = 0
    }
    if (evenement.nom !== 'touché' || evenement.pare || force <= 0) return
    const { x, y, z, coup } = evenement
    if (!coup.boxe) return
    const poids = borner((coup.poids - LEGER) / (1 - LEGER), 0, 1)
    const { temps } = this.volee
    const duree = melanger(...DURE, poids)
    this.volee.naitre(temps + duree, [x, y, z, this.tirage()], [temps, duree, melanger(...RAYON, poids) * force, poids], [evenement.dx, coup.boxe.monte, evenement.dz])
    this.ondes.push({ x, y, z, poids, force, grand: coup.grand === true, age: 0 })
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
    for (let i = this.ondes.length - 1; i >= 0; i--) {
      const { x, y, z, poids, force, grand, age } = this.ondes[i]!
      if (age >= SE_TORD) {
        this.ondes.splice(i, 1)
        continue
      }
      const part = age / SE_TORD
      this.loge.onder({ x, y, z, rayon: melanger(...ONDE, poids) * force * (1 - (1 - part) ** 2.5), force: Math.min(1, melanger(0.5, 1, poids) * force) * (1 - part) })
      if (grand) this.loge.assombrir(Math.min(0.85, SOMBRE * force) * (1 - palier(S_ECLAIRCIT * 0.4, S_ECLAIRCIT, age)))
      this.ondes[i]!.age += dt
    }
  }
}
