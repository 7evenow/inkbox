import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import HASARD from '../../../affichage/nuanceurs/hasard.glsl?raw'
import { hasard } from '../../../commun/maths'
import ENCRE_D_ECLAT from './nuanceurs/eclat-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/eclat.frag.glsl?raw'
import ECLAT from './nuanceurs/eclat.glsl?raw'
import SOMMETS from './nuanceurs/eclat.vert.glsl?raw'
import { type Suite, Volee } from './volee'

/** Autant vivent à la fois. */
const PLACES = 200
/** Pour chacun : d'où il part, vers où, de combien il l'accompagne, sa vie, et son genre. */
const CHAMPS = { depart: 3, lancee: 3, elan: 3, vie: 4, genre: 1 } as const

export type GenreDEclat = 'éclat' | 'cercle' | 'étincelle' | 'rayon'
const GENRES: readonly GenreDEclat[] = ['éclat', 'cercle', 'étincelle', 'rayon']
const NUL = new THREE.Vector3()

/** Le claquement de ses explosions : l'étoile derrière, le cercle qui s'ouvre, les rayons et les étincelles. */
export class Eclats {
  private readonly volee: Volee
  private readonly tirage = hasard(61)

  constructor(loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [HASARD, ECLAT, COULEURS], encre: [HASARD, ECLAT, ENCRE, ENCRE_D_ECLAT] })
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** `sens` : d'un éclat et du cercle, la direction du souffle, de longueur 1 ; d'un rayon, jusqu'où il va ; d'une étincelle, sa vitesse. */
  naitre(genre: GenreDEclat, ou: THREE.Vector3, sens: THREE.Vector3, duree: number, taille: number, { retard = 0, elan = NUL }: Suite = {}): void {
    const debut = this.volee.temps + retard
    this.volee.naitre(debut + duree, ou.toArray(), sens.toArray(), elan.toArray(), [debut, duree, taille, this.tirage()], [GENRES.indexOf(genre)])
  }
}
