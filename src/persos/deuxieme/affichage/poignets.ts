import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import { lisser, palier } from '../../../commun/maths'

const COTES = ['G', 'D'] as const
type Parts = Readonly<Record<'G' | 'D', number>>
/** Sur le côté, un poignet ne plie pas plus que ça. Il freine doucement avant. En radians. */
const [FREINE, BUTEE] = [(24 * Math.PI) / 180, (30 * Math.PI) / 180]
/** Plus bas que ça, sa main est posée au sol. Plus haut que ça, elle ne l'est plus. En mètres. */
const [POSEE, LEVEE] = [0.14, 0.3]
/** Une main qui se pose, ou se lève, change de règle à cette vivacité. */
const CHANGE = 30

const [repos, ecart, vrille, pli] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
const [axe, long] = [new THREE.Vector3(), new THREE.Vector3()]

/** Ce qu'il reste d'un pli sur le côté : tel quel tant qu'il est petit, puis de plus en plus retenu, sans jamais passer la butée. En radians. */
export function retenu(angle: number): number {
  const trop = Math.abs(angle) - FREINE
  return trop <= 0 ? angle : Math.sign(angle) * (FREINE + (BUTEE - FREINE) * Math.tanh(trop / (BUTEE - FREINE)))
}

/** De combien cette main est posée au sol, de 0 à 1. `haute` : à quelle hauteur du sol, en mètres. */
export const auSolDe = (haute: number): number => 1 - palier(POSEE, LEVEE, haute)

/** Ses poignets : ils plient sur le côté comme des vrais. Vers la paume, vers le dos de la main et en vrille, ses gestes ne changent pas. */
export class Poignets {
  private readonly mains: readonly { cote: 'G' | 'D'; os: THREE.Object3D; repos: THREE.Quaternion; long: THREE.Vector3; normale: THREE.Vector3 }[]
  private readonly libre = { G: 0, D: 0 }

  /** À créer tant qu'il est au repos. */
  constructor(perso: Perso) {
    perso.modele.updateMatrixWorld(true)
    const ou = (nom: string) => new THREE.Vector3().setFromMatrixPosition(perso.os(nom).matrixWorld)
    this.mains = COTES.map((cote) => {
      const os = perso.os(`main${cote}`)
      const versLesDoigts = ou(`majeur1${cote}`).sub(ou(`main${cote}`)).normalize()
      const normale = ou(`index1${cote}`).sub(ou(`petit1${cote}`)).cross(versLesDoigts).normalize()
      const dansLaMain = os.getWorldQuaternion(new THREE.Quaternion()).invert()
      return { cote, os, repos: os.quaternion.clone(), long: versLesDoigts.applyQuaternion(dansLaMain), normale: normale.applyQuaternion(dansLaMain) }
    })
  }

  /** À appeler une fois sa pose écrite, avant que ses mains rejoignent leurs prises. `libres` : de combien chacune est posée sur quelque chose, de 0 à 1. */
  avancer(libres: Parts, dt: number): void {
    for (const main of this.mains) {
      const libre = (this.libre[main.cote] = lisser(this.libre[main.cote], libres[main.cote], CHANGE, dt))
      if (libre > 0.999) continue
      ecart.copy(repos.copy(main.repos).invert()).multiply(main.os.quaternion)
      if (ecart.w < 0) ecart.set(-ecart.x, -ecart.y, -ecart.z, -ecart.w)
      // Ce qui tourne autour de la main d'un côté, ce qui la plie de l'autre.
      long.copy(main.long).multiplyScalar(axe.set(ecart.x, ecart.y, ecart.z).dot(main.long))
      vrille.set(long.x, long.y, long.z, ecart.w).normalize()
      pli.copy(vrille).invert().premultiply(ecart)
      const angle = 2 * Math.acos(Math.min(1, Math.abs(pli.w)))
      if (angle < FREINE) continue
      axe.set(pli.x, pli.y, pli.z).normalize().multiplyScalar(pli.w < 0 ? -angle : angle)
      const cote = axe.dot(main.normale)
      if (Math.abs(cote) <= FREINE) continue
      axe.addScaledVector(main.normale, (retenu(cote) - cote) * (1 - libre))
      const reste = axe.length()
      main.os.quaternion.copy(main.repos).multiply(pli.setFromAxisAngle(axe.normalize(), reste)).multiply(vrille)
      main.os.updateMatrixWorld(true)
    }
  }
}
