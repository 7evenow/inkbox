import * as THREE from 'three'
import { materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Perso } from '../../../affichage/perso'
import type { Rendu } from '../../../affichage/rendu'
import { approcher } from '../../../commun/maths'
import SOMMETS from './nuanceurs/flash.vert.glsl?raw'
import ENCRE_DU_SIGNE from './nuanceurs/signe-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/signe.frag.glsl?raw'
import SIGNE from './nuanceurs/signe.glsl?raw'
import type { VueDuPremier } from './vue'

/** La moitié de sa largeur, et de combien il est au-dessus du cou, en mètres. */
const [TAILLE, TETE] = [0.92, 0.14]
/** Il jaillit en ce temps, et se rétracte en celui-ci, en secondes. */
const [JAILLIT, RENTRE] = [0.09, 0.12]
/** Dessins par seconde, comme le reste de son encre. */
const CADENCE = 12

/** Quelqu'un va le frapper : des traits vibrent autour de sa tête, plus longs du côté du danger. Jaunes, c'est le moment d'esquiver. */
export class Signe {
  private readonly forme = new THREE.BufferGeometry()
  private readonly uniformes = {
    uOu: { value: new THREE.Vector3() },
    uSens: { value: new THREE.Vector2(0, 1) },
    uTaille: { value: TAILLE },
    uDessin: { value: 0 },
    /** De 0 à 1 : à quel point il est sorti. */
    uSorti: { value: 0 },
    uMaintenant: { value: 0 },
  }
  private readonly tete: THREE.Object3D
  private temps = 0

  constructor(rendu: Rendu, perso: Perso) {
    this.tete = perso.os('tete')
    this.forme.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    this.forme.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
    this.forme.setIndex([0, 1, 2, 0, 2, 3])
    const options = { side: THREE.DoubleSide }
    rendu.ajouter({
      aplats: materiau(SOMMETS, [SIGNE, COULEURS], this.uniformes, options),
      encre: materiau(SOMMETS, [ENCRE, SIGNE, ENCRE_DU_SIGNE], this.uniformes, options),
    })(this.forme)
    this.forme.setDrawRange(0, 0)
  }

  /** À appeler une fois sa pose choisie. */
  avancer({ menace, maintenant }: VueDuPremier, oeil: THREE.Camera, dt: number): void {
    const { uOu, uSens, uDessin, uSorti, uMaintenant } = this.uniformes
    uSorti.value = approcher(uSorti.value, menace ? 1 : 0, dt / (menace ? JAILLIT : RENTRE))
    this.forme.setDrawRange(0, uSorti.value > 0 ? 6 : 0)
    if (uSorti.value === 0) return
    this.temps += dt
    uDessin.value = Math.floor(this.temps * CADENCE)
    uOu.value.setFromMatrixPosition(this.tete.matrixWorld).y += TETE
    if (!menace) return
    uMaintenant.value = maintenant ? 1 : 0
    SENS.set(menace.x, menace.y + 1.4, menace.z).sub(uOu.value).transformDirection(oeil.matrixWorldInverse)
    // Juste devant ou derrière lui, le danger se lit vers le haut ou vers le bas de l'image.
    uSens.value.set(SENS.x, SENS.y - 0.35 * SENS.z).normalize()
  }
}

const SENS = new THREE.Vector3()
