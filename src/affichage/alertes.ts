import * as THREE from 'three'
import { approcher, lisser } from '../commun/maths'
import { type Loge, ORDRE } from './loge'
import { materiau } from './materiau'
import COULEURS from './nuanceurs/alerte.frag.glsl?raw'
import SOMMETS from './nuanceurs/alerte.vert.glsl?raw'
import type { GenreDAlerte } from './vue'

/** La moitié de sa largeur, et de combien elle est au-dessus du cou, en mètres. */
const [TAILLE, TETE] = [0.44, 0.66]
/** Elle jaillit en ce temps, et s'éteint en celui-ci, en secondes. */
const [JAILLIT, RENTRE] = [0.14, 0.18]
/** Au bon moment, un anneau s'en échappe en ce temps, en secondes. */
const S_OUVRE = 0.3
/** La nuit, elle ne brille qu'en partie, sinon elle éblouit. */
const ADOUCIE = 0.76
/** Elle se fond dans l'image, sans trait autour. */
const LUEUR = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ConstantAlphaFactor, blendAlpha: ADOUCIE, blendDstAlpha: THREE.OneMinusSrcAlphaFactor } as const
/** À quelle vitesse elle grandit quand c'est le moment. */
const GRANDIT = 40
/** Bleue, un coup arrive. Jaune, c'est maintenant. Rouge, il ne se pare pas. */
export const TEINTES: Readonly<Record<GenreDAlerte, THREE.Color>> = {
  coup: new THREE.Color().setRGB(0.2, 0.56, 1),
  maintenant: new THREE.Color().setRGB(1, 0.78, 0.12),
  imparable: new THREE.Color().setRGB(1, 0.13, 0.16),
}

/** L'aura d'un seul. */
class Alerte {
  /** Quel mannequin elle entoure. */
  qui = -1
  private readonly forme = new THREE.BufferGeometry()
  private readonly uniformes = {
    uOu: { value: new THREE.Vector3() },
    uTaille: { value: TAILLE },
    uTemps: { value: 0 },
    uOnde: { value: 0 },
    /** De 0 à 1 : à quel point elle est sortie, et si c'est le moment. */
    uSorti: { value: 0 },
    uPresse: { value: 0 },
    uTeinte: { value: new THREE.Color() },
    uMaintenant: { value: TEINTES.maintenant },
  }

  constructor(loge: Loge) {
    this.forme.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(12), 3))
    this.forme.setAttribute('coin', new THREE.Float32BufferAttribute([-1, -1, 1, -1, 1, 1, -1, 1], 2))
    this.forme.setIndex([0, 1, 2, 0, 2, 3])
    loge.ajouter({
      aplats: materiau(SOMMETS, COULEURS, this.uniformes, LUEUR),
      encre: materiau(SOMMETS, COULEURS, this.uniformes, { visible: false }),
      ordre: ORDRE.lueur,
    })(this.forme)
    this.forme.setDrawRange(0, 0)
  }

  avancer(genre: GenreDAlerte | null, presse: boolean, tete: THREE.Object3D, dt: number): void {
    const { uOu, uTemps, uOnde, uSorti, uPresse, uTeinte } = this.uniformes
    if (genre && uSorti.value === 0) uPresse.value = uOnde.value = 0
    uSorti.value = approcher(uSorti.value, genre ? 1 : 0, dt / (genre ? JAILLIT : RENTRE))
    this.forme.setDrawRange(0, uSorti.value > 0 ? 6 : 0)
    if (uSorti.value === 0) {
      this.qui = -1
      return
    }
    uTemps.value += dt
    if (presse || uOnde.value > 0) uOnde.value = Math.min(1, uOnde.value + dt / S_OUVRE)
    uPresse.value = lisser(uPresse.value, presse ? 1 : 0, GRANDIT, dt)
    // Sa pose vient d'être choisie : sans ça, elle traînerait d'une image derrière lui.
    tete.updateWorldMatrix(true, false)
    uOu.value.setFromMatrixPosition(tete.matrixWorld).y += TETE
    if (genre) uTeinte.value.copy(TEINTES[genre])
  }

  eteindre(): void {
    this.qui = -1
    this.uniformes.uSorti.value = 0
    this.forme.setDrawRange(0, 0)
  }
}

/** L'indicateur d'esquive, au-dessus de la tête du perso visé. Le même pour tous les persos, et rien sur ceux qui frappent. */
export class Alertes {
  /** Deux frappent au plus, et le précédent finit de s'éteindre. */
  private readonly toutes: readonly Alerte[]

  constructor(loge: Loge) {
    this.toutes = Array.from({ length: 4 }, () => new Alerte(loge))
  }

  /** `teteDe` : l'os de la tête de chacun. À appeler une fois leur pose choisie. */
  avancer(eux: readonly { alerte: GenreDAlerte | null; presse: boolean }[], teteDe: (n: number) => THREE.Object3D, dt: number): void {
    eux.forEach(({ alerte }, n) => {
      if (!alerte || this.toutes.some(({ qui }) => qui === n)) return
      const libre = this.toutes.find(({ qui }) => qui < 0)
      if (libre) libre.qui = n
    })
    for (const une of this.toutes) if (une.qui >= 0) une.avancer(eux[une.qui]!.alerte, eux[une.qui]!.presse, teteDe(une.qui), dt)
  }

  effacer(): void {
    for (const une of this.toutes) une.eteindre()
  }
}
