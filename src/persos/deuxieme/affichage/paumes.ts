import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'

/** Le creux de sa main, depuis le poignet, vers le bout des doigts. En mètres. */
const LONG = 0.09

/** D'où partent ses explosions : le creux de chaque main. À créer tant qu'elle est au repos. */
export class Paumes {
  private readonly mains: Record<'G' | 'D', { os: THREE.Object3D; creux: THREE.Vector3 }>

  constructor(perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    const creuser = (cote: 'G' | 'D') => {
      const os = perso.os(`main${cote}`)
      const poignet = new THREE.Vector3().setFromMatrixPosition(os.matrixWorld)
      const coude = new THREE.Vector3().setFromMatrixPosition(perso.os(`avantbras${cote}`).matrixWorld)
      const creux = os.worldToLocal(poignet.clone().add(poignet.clone().sub(coude).setLength(LONG)))
      return { os, creux }
    }
    this.mains = { G: creuser('G'), D: creuser('D') }
  }

  /** `main` : 1 la gauche, -1 la droite. */
  trouver(main: number, ou: THREE.Vector3): THREE.Vector3 {
    const { os, creux } = this.mains[main > 0 ? 'G' : 'D']
    return ou.copy(creux).applyMatrix4(os.matrixWorld)
  }
}
