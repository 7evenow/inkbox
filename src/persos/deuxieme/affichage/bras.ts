import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'
import { palier } from '../../../commun/maths'

/** Quand sa main la pousse, son bras est tendu tout de suite, le reste ce temps-là, puis revient près d'elle. En secondes. */
const [SORT, TENDU, REVIENT] = [0.03, 0.1, 0.26]
/** Elle sait qu'elle va pousser : il sort déjà ce temps-là avant, en secondes. */
export const PREVU = 0.09
/** Son bras part à l'opposé de là où elle va, et toujours un peu derrière elle : jamais en croix. */
const DERRIERE = 0.5

/** Une main qui pousse. `age` : le temps depuis son explosion, négatif si elle s'y prépare. */
interface Main {
  readonly bras: THREE.Object3D
  readonly avantbras: THREE.Object3D
  readonly sens: THREE.Vector3
  age: number
  part: number
}

/** Ses bras la dirigent, chacun de son côté : celui qui pousse sort d'un coup, l'explosion part de sa paume, et tout son corps va de l'autre côté. */
export class Bras {
  private readonly mains: Record<'G' | 'D', Main>

  constructor(perso: Perso) {
    const main = (cote: 'G' | 'D'): Main => ({ bras: perso.os(`bras${cote}`), avantbras: perso.os(`avantbras${cote}`), sens: new THREE.Vector3(), age: Infinity, part: 0 })
    this.mains = { G: main('G'), D: main('D') }
  }

  oublier(): void {
    for (const main of [this.mains.G, this.mains.D]) main.age = Infinity
  }

  /** `x`… : là où ça la pousse, de longueur 1. `dans` : le temps avant l'explosion, en secondes. */
  pousser({ x, y, z }: { x: number; y: number; z: number }, cap: number, dans = 0): void {
    for (const cote of mainsQuiPoussent(x, z, cap)) {
      const main = this.mains[cote > 0 ? 'G' : 'D']
      main.sens.set(-x - Math.sin(cap) * DERRIERE, -y, -z - Math.cos(cap) * DERRIERE).normalize()
      main.age = -dans
    }
  }

  /** Cette main-là se tend vers là, de longueur 1 : elle y jette une explosion. `dans` : le temps avant, en secondes. */
  viser(cote: number, { x, y, z }: { x: number; y: number; z: number }, dans = 0): void {
    const main = this.mains[cote > 0 ? 'G' : 'D']
    main.sens.set(x, y, z).normalize()
    // Déjà tendue, elle le reste.
    main.age = dans === 0 && Math.abs(main.age) < SORT ? main.age : -dans
  }

  /** Une fois sa pose écrite. */
  avancer(dt: number): void {
    for (const main of [this.mains.G, this.mains.D]) {
      const { age, sens, bras, avantbras } = main
      if (age > TENDU + REVIENT) continue
      const part = age < 0 ? palier(-PREVU, 0, age) : palier(-SORT, SORT * 0.5, age) * (1 - palier(TENDU, TENDU + REVIENT, age))
      main.age += dt
      if (part < 0.01) continue
      tendre(bras, sens, part)
      tendre(avantbras, sens, part)
    }
  }
}

/** Pour aller à gauche, c'est la droite qui pousse. Vers le haut ou le bas, les deux. 1 : la gauche, -1 : la droite. */
export function mainsQuiPoussent(dx: number, dz: number, cap: number): readonly (1 | -1)[] {
  const aGauche = dx * Math.cos(cap) - dz * Math.sin(cap)
  return Math.abs(aGauche) < 0.4 ? [1, -1] : [aGauche > 0 ? -1 : 1]
}

/** Tourne cet os vers là, de cette part du chemin. Il est dessiné le long de son axe y. */
function tendre(os: THREE.Object3D, sens: THREE.Vector3, part: number): void {
  os.updateWorldMatrix(true, false)
  os.getWorldQuaternion(ICI)
  TOUR.setFromUnitVectors(LONG.set(0, 1, 0).applyQuaternion(ICI), sens)
  ICI.premultiply(DROIT.identity().slerp(TOUR, part))
  os.quaternion.copy(os.parent!.getWorldQuaternion(PORTE).invert()).multiply(ICI)
}

const LONG = new THREE.Vector3()
const [ICI, TOUR, DROIT, PORTE] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
