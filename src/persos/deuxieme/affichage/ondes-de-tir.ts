import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { hasard } from '../../../commun/maths'
import { LUMINEUSES } from './etoiles'
import COULEURS from './nuanceurs/onde.frag.glsl?raw'
import SOMMETS from './nuanceurs/onde.vert.glsl?raw'
import { SANS_TRAIT, Volee } from './volee'

const PLACES = 72
const CHAMPS = { ou: 3, vie: 4, sens: 4 } as const
const [ANNEAU, DOME, AIGUILLE] = [0, 1, 2] as const
/** L'aiguille est redessinée à chaque image : elle ne dure que le temps d'une, en secondes. */
const UNE_IMAGE = 0.012

/** L'air que ses tirs bousculent. Blanc et gris, jamais orange : ce qui file est un souffle, pas une flamme. */
export class OndesDeTir {
  private readonly volee: Volee
  private readonly tirage = hasard(83)

  constructor(loge: Loge) {
    const carre = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    carre.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2)).setIndex([0, 1, 2, 0, 2, 3])
    this.volee = new Volee(loge, carre, CHAMPS, PLACES, { sommets: [SOMMETS], aplats: [COULEURS], encre: [SANS_TRAIT] }, {}, {}, LUMINEUSES)
  }

  vider(): void {
    this.volee.vider()
  }

  avancer(dt: number): void {
    this.volee.avancer(dt)
  }

  /** Un anneau d'air s'ouvre en travers de `sens`. */
  cercler(ou: THREE.Vector3, sens: THREE.Vector3, rayon: number, duree: number, retard = 0): void {
    this.naitre(ou, sens, rayon, duree, ANNEAU, retard)
  }

  /** La bulle d'une explosion : elle s'ouvre d'un coup, de tous les côtés. */
  gonfler(ou: THREE.Vector3, rayon: number, duree: number, retard = 0): void {
    this.naitre(ou, HAUT, rayon, duree, DOME, retard)
  }

  /** Le tir lui-même, à cette image : `ou` sa pointe, `long` sa traîne, en mètres. */
  percer(ou: THREE.Vector3, sens: THREE.Vector3, long: number): void {
    this.naitre(ou, sens, long, UNE_IMAGE, AIGUILLE, 0)
  }

  private naitre(ou: THREE.Vector3, sens: THREE.Vector3, rayon: number, duree: number, sorte: number, retard: number): void {
    const debut = this.volee.temps + retard
    this.volee.naitre(debut + duree, ou.toArray(), [debut, duree, rayon, this.tirage()], [sens.x, sens.y, sens.z, sorte])
  }
}

const HAUT = new THREE.Vector3(0, 1, 0)
