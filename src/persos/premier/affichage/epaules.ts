import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'

/** La part de ce qui fait rouler ses épaules que ses bras ne suivent pas. */
const RETENUE = 0.65

/**
 * En courant, ses épaules tournent à chaque foulée. Sa lame est aussi longue que lui : si son bras suivait,
 * elle balaierait tout. Ses bras armés restent donc presque en place, et ses épaules roulent dessous.
 */
export class Epaules {
  /** Du torse jusqu'au modèle. */
  private readonly tronc: THREE.Object3D[] = []
  private readonly repos = new THREE.Quaternion()
  private readonly epaules: Record<'G' | 'D', THREE.Object3D>

  constructor(perso: Perso) {
    for (let os: THREE.Object3D | null = perso.os('torse'); os && os !== perso.modele; os = os.parent) this.tronc.push(os)
    this.orienter(this.repos).invert()
    this.epaules = { G: perso.os('epauleG'), D: perso.os('epauleD') }
  }

  /** À appeler une fois la pose écrite. `part` : de 0 à 1. */
  retenir(cotes: readonly ('G' | 'D')[], part: number): void {
    const torse = this.orienter(TORSE)
    ROULE.copy(torse).multiply(this.repos)
    // Penché en avant, mais ni tourné ni incliné : c'est là qu'il porterait ses bras sans courir.
    TOUR.setFromAxisAngle(A_GAUCHE, 2 * Math.atan2(ROULE.x, ROULE.w))
    TOUR.slerp(ROULE, 1 - RETENUE * part).multiply(ROULE.invert())
    // Le même tour, vu depuis le torse.
    TOUR.multiply(torse).premultiply(torse.invert())
    for (const cote of cotes) this.epaules[cote].quaternion.premultiply(TOUR)
  }

  private orienter(cible: THREE.Quaternion): THREE.Quaternion {
    cible.identity()
    for (const os of this.tronc) cible.premultiply(os.quaternion)
    return cible
  }
}

const A_GAUCHE = new THREE.Vector3(1, 0, 0)
const [TORSE, ROULE, TOUR] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
