import * as THREE from 'three'
import { attributVif } from '../../../../affichage/materiau'
import { palier } from '../../../../commun/maths'
import type { Flaque } from '../../simulation/combat/flaque'

/** Les points de son tour, et de bas en haut. */
const [TOUR, ETAGES] = [144, 8]
/** Au plus haut, en mètres. Elle se dresse, puis retombe, entre ces moments après l'ouverture, en secondes. */
const HAUTE = 2.6
const [SE_DRESSE, RETOMBE] = [[0.02, 0.24], [0.4, 1]] as const
/** Elle se penche au-dehors d'autant, pour un mètre de haut. */
const PENCHE = 0.5
/** Plus basse que ça, on ne la dessine pas. Son pied est noyé d'autant dans la flaque : rien ne les sépare. En mètres. */
const [RASE, NOYE] = [0.3, 0.12]

/** Son territoire s'ouvre : au front de l'encre qui s'étale, un rouleau se dresse tout autour, puis s'abat. */
export class Couronne {
  readonly forme = new THREE.BufferGeometry()
  private readonly positions = new Float32Array(TOUR * ETAGES * 3)

  constructor() {
    const bords = new Float32Array(TOUR * ETAGES)
    const triangles: number[] = []
    for (let n = 0; n < TOUR; n++) {
      for (let e = 0; e < ETAGES; e++) {
        const [i, j] = [e * TOUR + n, e * TOUR + ((n + 1) % TOUR)]
        bords[i] = 0.55 + (0.45 * e) / (ETAGES - 1)
        if (e < ETAGES - 1) triangles.push(i, j, i + TOUR, j, j + TOUR, i + TOUR)
      }
    }
    this.forme.setAttribute('position', attributVif(this.positions, 3))
    this.forme.setAttribute('bord', new THREE.BufferAttribute(bords, 1))
    this.forme.setIndex(triangles)
    this.effacer()
  }

  effacer(): void {
    this.forme.setDrawRange(0, 0)
  }

  /** `sol` : la hauteur du sol au bord, dans cette direction. */
  avancer(flaque: Flaque, sol: (vers: number) => number): void {
    const { depuis, etendue } = flaque
    const haut = HAUTE * palier(...SE_DRESSE, depuis) * (1 - palier(...RETOMBE, depuis))
    this.forme.setDrawRange(0, haut > RASE ? Infinity : 0)
    if (haut <= RASE) return
    for (let n = 0; n < TOUR; n++) {
      const vers = (n / TOUR) * Math.PI * 2
      const [sin, cos] = [Math.sin(vers), Math.cos(vers)]
      const langue = haut * (0.62 + 0.24 * Math.sin(vers * 9 + flaque.x + depuis * 3) + 0.14 * Math.sin(vers * 23 - depuis * 7))
      const [pied, bas] = [flaque.bord(vers) * etendue * 0.93, sol(vers)]
      for (let e = 0; e < ETAGES; e++) {
        const part = e / (ETAGES - 1)
        const loin = pied + langue * PENCHE * part * part
        this.positions.set([flaque.x + sin * loin, bas - NOYE + langue * Math.sin(part * 1.45), flaque.z + cos * loin], (e * TOUR + n) * 3)
      }
    }
    this.forme.attributes.position!.needsUpdate = true
  }
}
