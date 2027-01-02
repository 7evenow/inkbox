import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'

/** Le creux de sa main, depuis le poignet, vers le bout des doigts. En mètres. */
const LONG = 0.09

/** D'où partent ses explosions : le creux de chaque main. À créer tant qu'elle est au repos. */
export class Paumes {
  private readonly mains: Record<'G' | 'D', { os: THREE.Object3D; coude: THREE.Object3D; creux: THREE.Vector3 }>

  constructor(private readonly perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    const creuser = (cote: 'G' | 'D') => {
      const [os, coude] = [perso.os(`main${cote}`), perso.os(`avantbras${cote}`)]
      const poignet = new THREE.Vector3().setFromMatrixPosition(os.matrixWorld)
      const versElle = new THREE.Vector3().setFromMatrixPosition(coude.matrixWorld).sub(poignet).setLength(LONG)
      return { os, coude, creux: os.worldToLocal(poignet.sub(versElle)) }
    }
    this.mains = { G: creuser('G'), D: creuser('D') }
  }

  /** `main` : 1 la gauche, -1 la droite. */
  trouver(main: number, ou: THREE.Vector3): THREE.Vector3 {
    const { os, creux } = this.mains[main > 0 ? 'G' : 'D']
    return ou.copy(creux).applyMatrix4(os.matrixWorld)
  }

  /** Devant son ventre, de longueur 1 : vers le sol quand elle vole à plat, devant elle quand elle est droite. */
  duVentre(cap: number, sens: THREE.Vector3): THREE.Vector3 {
    const axe = sens.setFromMatrixPosition(this.perso.os('tete').matrixWorld).sub(COUDE.setFromMatrixPosition(this.perso.os('bassin').matrixWorld)).normalize()
    const [x, z] = [Math.sin(cap), Math.cos(cap)]
    const [haut, devant] = [axe.y, axe.x * x + axe.z * z]
    return sens.set(x * haut, -devant, z * haut).normalize()
  }

  /** Et là où est ce pied. */
  duPied(pied: number, ou: THREE.Vector3): THREE.Vector3 {
    return ou.setFromMatrixPosition(this.perso.os(pied > 0 ? 'piedG' : 'piedD').matrixWorld)
  }

  /** Et son coude. */
  duCoude(main: number, ou: THREE.Vector3): THREE.Vector3 {
    return ou.setFromMatrixPosition(this.mains[main > 0 ? 'G' : 'D'].coude.matrixWorld)
  }

  /** Le sens de son avant-bras, du coude vers la main, de longueur 1. */
  viser(main: number, sens: THREE.Vector3): THREE.Vector3 {
    const { os, coude } = this.mains[main > 0 ? 'G' : 'D']
    return sens.setFromMatrixPosition(os.matrixWorld).sub(COUDE.setFromMatrixPosition(coude.matrixWorld)).normalize()
  }
}

const COUDE = new THREE.Vector3()
