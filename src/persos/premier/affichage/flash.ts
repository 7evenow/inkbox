import * as THREE from 'three'
import { materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Loge } from '../../../affichage/loge'
import { hasard } from '../../../commun/maths'
import ENCRE_DU_FLASH from './nuanceurs/flash-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/flash.frag.glsl?raw'
import FLASH from './nuanceurs/flash.glsl?raw'
import SOMMETS from './nuanceurs/flash.vert.glsl?raw'

/** Trois dessins, et le temps que chacun reste, en secondes. */
const DESSINS = [0.05, 0.05, 0.05]
/** La lumière qu'il jette autour de lui, et sa portée pour une taille d'un mètre. */
const [LUMIERE, PORTEE] = [[0.55, 0.38, 1], 5] as const

/** L'éclair d'un coup qui touche. Il vit au temps de la page : on le voit pendant que le jeu retient son souffle. */
export class Flash {
  private readonly forme = new THREE.BufferGeometry()
  private readonly uniformes = {
    uOu: { value: new THREE.Vector3() },
    uSens: { value: new THREE.Vector2(1, 0) },
    uTaille: { value: 1 },
    uDessin: { value: 0 },
    uHasard: { value: 0 },
  }
  private readonly tirage = hasard(23)
  private readonly sens = new THREE.Vector3()
  private age = Infinity

  constructor(private readonly loge: Loge) {
    this.forme.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    this.forme.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
    this.forme.setIndex([0, 1, 2, 0, 2, 3])
    this.effacer()
    const options = { side: THREE.DoubleSide }
    loge.ajouter({
      aplats: materiau(SOMMETS, [FLASH, COULEURS], this.uniformes, options),
      encre: materiau(SOMMETS, [ENCRE, FLASH, ENCRE_DU_FLASH], this.uniformes, options),
    })(this.forme)
  }

  effacer(): void {
    this.age = Infinity
    this.forme.setDrawRange(0, 0)
  }

  /** `sens` : la direction du coup. `taille` : la moitié de sa largeur, en mètres. */
  jaillir(ou: THREE.Vector3, sens: THREE.Vector3, taille: number): void {
    this.uniformes.uOu.value.copy(ou)
    this.uniformes.uTaille.value = taille
    this.uniformes.uHasard.value = this.tirage()
    this.sens.copy(sens)
    this.age = 0
    this.forme.setDrawRange(0, 6)
  }

  avancer(oeil: THREE.Camera, dt: number): void {
    if (this.age === Infinity) return
    const { uSens, uDessin } = this.uniformes
    SENS.copy(this.sens).transformDirection(oeil.matrixWorldInverse)
    if (Math.hypot(SENS.x, SENS.y) > 0.05) uSens.value.set(SENS.x, SENS.y).normalize()
    let reste = this.age
    const dessin = DESSINS.findIndex((duree) => (reste -= duree) < 0)
    if (dessin < 0) return this.effacer()
    uDessin.value = dessin
    const { x, y, z } = this.uniformes.uOu.value
    this.loge.luire({ x, y, z, portee: PORTEE * this.uniformes.uTaille.value, couleur: LUMIERE, force: 1 - dessin / DESSINS.length })
    this.age += dt
  }
}

const SENS = new THREE.Vector3()
