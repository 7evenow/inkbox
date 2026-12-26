import * as THREE from 'three'
import { borner } from '../../../../commun/maths'

const IMAGES = 64

/** Comment son bras était tourné, ces dernières images : ce qui prolonge le bras le suit avec du retard, comme un fouet. */
export class Traine {
  private readonly passe = Array.from({ length: IMAGES }, () => ({ tour: new THREE.Quaternion(), heure: 0 }))
  private tete = 0
  private retenues = 0
  private temps = 0

  effacer(): void {
    this.retenues = 0
  }

  retenir(tour: THREE.Quaternion, dt: number): void {
    this.temps += dt
    this.tete = (this.tete + 1) % IMAGES
    const ici = this.passe[this.tete]!
    ici.tour.copy(tour)
    ici.heure = this.temps
    this.retenues = Math.min(IMAGES, this.retenues + 1)
  }

  /** Comment il était tourné il y a tant de secondes. */
  retrouver(depuis: number, tour: THREE.Quaternion): THREE.Quaternion {
    const heure = this.temps - depuis
    let apres = this.passe[this.tete]!
    let avant = apres
    for (let recul = 1; recul < this.retenues && avant.heure > heure; recul++) {
      apres = avant
      avant = this.passe[(this.tete - recul + IMAGES) % IMAGES]!
    }
    const part = apres === avant ? 0 : borner((heure - avant.heure) / (apres.heure - avant.heure), 0, 1)
    return tour.slerpQuaternions(avant.tour, apres.tour, part)
  }
}
