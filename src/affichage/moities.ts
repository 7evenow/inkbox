import * as THREE from 'three'
import type { Mannequin } from '../simulation/combat/mannequin'
import type { Perso } from './perso'
import type { Rendu } from './rendu'

/** Ses deux moitiés s'écartent vite, puis ralentissent, à cette vivacité. */
const FREINE = 3.2
/** Chacune bascule de son côté, de cet angle au plus, en radians, en ce temps, en secondes. Coupé à plat, le haut part en arrière. */
const [BASCULE, EN] = [1.45, 0.75]
/** Le haut glisse d'abord sur la coupe, puis tombe à cette allure, en m/s². Coupé en plein vol, il part d'abord vers le ciel, et tourne bien plus. */
const [TOMBE, TOURNOIE] = [9, 3]

/** Un mannequin que la lame a coupé en deux : lui, et son double. Chacun ne montre que sa moitié. */
export class Moities {
  private readonly double: Perso
  readonly montrer: (visible: boolean) => void
  /** Le plan de la coupe à l'instant où elle est faite : par où elle passe, depuis ses pieds. */
  private readonly ou = new THREE.Vector3()
  private avant = Infinity
  private autre: Perso | null = null

  constructor(rendu: Rendu, perso: Perso) {
    this.double = perso.dedoubler()
    this.montrer = rendu.habiter(this.double)
    this.montrer(false)
  }

  effacer(): void {
    if (!this.autre) return
    this.montrer(false)
    this.autre.fondu.uCoupe.value.set(0, 0, 0, 0)
    this.autre = null
    this.avant = Infinity
  }

  /** `perso` vient de prendre sa pose et sa place. `depuis` : temps depuis la coupe, en secondes. */
  ouvrir(perso: Perso, { x, y, z, ecarte, vole }: NonNullable<Mannequin['coupe']>, depuis: number): void {
    if (depuis < this.avant) {
      perso.place.updateMatrixWorld(true)
      this.ou.setFromMatrixPosition(perso.os('torse').matrixWorld).sub(perso.place.position)
    }
    this.avant = depuis
    this.autre = perso
    this.double.copier(perso)
    this.double.place.position.copy(perso.place.position)
    this.double.place.quaternion.copy(perso.place.quaternion)
    const { uVide, uCoule } = this.double.fondu
    uVide.value = perso.fondu.uVide.value
    uCoule.value = perso.fondu.uCoule.value
    const loin = (ecarte * (1 - Math.exp(-FREINE * depuis))) / FREINE
    this.placer(perso, SENS.set(x, y, z), loin, vole, depuis)
    this.placer(this.double, SENS.set(-x, -y, -z), loin, vole, depuis)
    this.double.place.updateMatrixWorld(true)
  }

  private placer({ place, fondu }: Perso, sens: THREE.Vector3, loin: number, vole: boolean, depuis: number): void {
    // Coupé à plat, le haut part dans son dos, et le bas tombe à genoux, devant lui.
    const aPlat = Math.abs(sens.y)
    COTE.set(0, 0, sens.y > 0 ? -1 : 0.45).applyQuaternion(place.quaternion).multiplyScalar(aPlat)
    COTE.x += sens.x
    COTE.z += sens.z
    COTE.setY(0).normalize()
    const part = Math.min(1, depuis / EN)
    const enHaut = sens.y > 0.5
    TOUR.setFromAxisAngle(AXE.set(COTE.z, 0, -COTE.x), BASCULE * (enHaut && vole ? part * TOURNOIE : part * part * (sens.y < -0.5 ? 0.5 : 1)))
    // Elle bascule autour de ses pieds, ou du bas de la coupe si elle est au-dessus.
    PIVOT.copy(this.ou).multiplyScalar(enHaut ? 0.9 : 0)
    place.position.addScaledVector(COTE, loin).add(PIVOT)
    PIVOT.applyQuaternion(TOUR)
    place.position.sub(PIVOT)
    if (enHaut) place.position.y += Math.max(-this.ou.y * 0.9, (vole ? loin : 0) - (TOMBE * depuis * depuis) / 2)
    place.quaternion.premultiply(TOUR)
    sens.applyQuaternion(TOUR)
    PIVOT.copy(this.ou).applyQuaternion(TOUR).add(place.position)
    fondu.uCoupe.value.set(sens.x, sens.y, sens.z, sens.dot(PIVOT))
  }
}

const [SENS, COTE, AXE, PIVOT] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const TOUR = new THREE.Quaternion()
