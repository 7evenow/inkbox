import * as THREE from 'three'
import type { Perso } from '../affichage/perso'
import { borner } from '../commun/maths'

/** Le bord de la poche, depuis le bassin d'un corps au repos : de côté, vers le haut, devant. En mètres. */
const BORD = new THREE.Vector3(0.15, -0.03, 0.085)
/** Le coude va vers le dehors et un peu vers l'arrière. */
const COUDE = new THREE.Vector3(1, 0, -0.5)
/** Ce qui reste d'une main rentrée dans la poche : rien ne doit dépasser du jean. */
const RENTREE = 0.02

export type Main = 'G' | 'D'

/**
 * Les mains d'un acteur restent dans les poches de son jean. Le poignet est tenu au bord de la poche, à la même place par rapport
 * aux hanches quoi que fasse le reste du corps, et la main, rentrée dedans, ne dépasse jamais du tissu au fil du pas.
 */
export class Poches {
  /** Le bord de chaque poche, dans le repère du bassin. */
  private readonly bords: Readonly<Record<Main, THREE.Vector3>>
  /** La façon dont le bassin est tourné au repos, à l'envers. */
  private readonly repos = new THREE.Quaternion()

  /** À construire sur un corps encore au repos. */
  constructor(private readonly corps: Perso) {
    corps.place.updateMatrixWorld(true)
    this.repos.copy(corps.place.quaternion).invert().multiply(corps.os('bassin').getWorldQuaternion(new THREE.Quaternion())).invert()
    const bord = (cote: number) => new THREE.Vector3(BORD.x * cote, BORD.y, BORD.z).applyQuaternion(this.repos)
    this.bords = { G: bord(1), D: bord(-1) }
  }

  /** La pose est écrite, les matrices à jour. `part` : à quel point cette main est dans sa poche, de 0 à 1. */
  tenir(main: Main, part: number): void {
    const [haut, bas, bout] = [this.corps.os(`bras${main}`), this.corps.os(`avantbras${main}`), this.corps.os(`main${main}`)]
    const rentree = borner((part - 0.6) / 0.4, 0, 1)
    bout.scale.setScalar(1 - (1 - RENTREE) * rentree * rentree * (3 - 2 * rentree))
    if (part <= 0) return
    AVANT_HAUT.copy(haut.quaternion)
    AVANT_BAS.copy(bas.quaternion)
    const bassin = this.corps.os('bassin')
    bassin.getWorldPosition(VISE)
    VISE.add(ICI.copy(this.bords[main]).applyQuaternion(bassin.getWorldQuaternion(PARENT)))
    haut.getWorldPosition(E)
    bas.getWorldPosition(C)
    bout.getWorldPosition(P)
    const [l1, l2] = [C.distanceTo(E), P.distanceTo(C)]
    VERS.subVectors(VISE, E)
    const d = borner(VERS.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3)
    VERS.normalize()
    // Le coude : sur le cercle des places possibles, du côté voulu.
    const long = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
    DEHORS.set(COUDE.x * (main === 'G' ? 1 : -1), COUDE.y, COUDE.z).applyQuaternion(this.corps.place.quaternion)
    DEHORS.addScaledVector(VERS, -DEHORS.dot(VERS)).normalize()
    ICI.copy(E).addScaledVector(VERS, long).addScaledVector(DEHORS, Math.sqrt(Math.max(0, l1 * l1 - long * long)))
    tourner(haut, C.sub(E).normalize(), U.subVectors(ICI, E).normalize())
    bas.getWorldPosition(C)
    bout.getWorldPosition(P)
    tourner(bas, P.sub(C).normalize(), U.subVectors(VISE, C).normalize())
    haut.quaternion.slerpQuaternions(AVANT_HAUT, TOUR.copy(haut.quaternion), part)
    bas.quaternion.slerpQuaternions(AVANT_BAS, TOUR.copy(bas.quaternion), part)
    haut.updateWorldMatrix(false, true)
  }
}

/** Tourne un os pour que ce qui pointait par là pointe par ici, dans le monde. */
function tourner(os: THREE.Object3D, de: THREE.Vector3, vers: THREE.Vector3): void {
  os.parent!.updateWorldMatrix(true, false)
  os.parent!.getWorldQuaternion(PARENT)
  TOUR.setFromUnitVectors(de, vers)
  os.quaternion.premultiply(PARENT).premultiply(TOUR).premultiply(PARENT.invert())
  os.updateWorldMatrix(false, true)
}

const [VISE, ICI, E, C, P, VERS, DEHORS, U] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const [PARENT, TOUR, AVANT_HAUT, AVANT_BAS] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
