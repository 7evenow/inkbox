import * as THREE from 'three'
import type { Loge } from '../../../affichage/loge'
import { attributVif, materiau } from '../../../affichage/materiau'
import ENCRE from '../../../affichage/nuanceurs/encre.glsl?raw'
import type { Perso } from '../../../affichage/perso'
import COPIE from './nuanceurs/copie.glsl?raw'
import ENCRE_DE_COPIE from './nuanceurs/copie-encre.frag.glsl?raw'
import COULEURS from './nuanceurs/copie.frag.glsl?raw'
import SOMMETS from './nuanceurs/copie.vert.glsl?raw'

/** Un gros coup en laisse autant, une toutes les tant de secondes, et chacune reste ce temps-là. */
const [COMBIEN, TOUS_LES, RESTE] = [3, 1 / 60, 0.13]
/** De la plus ancienne à la dernière. */
const TONS = [[1, 0.78, 0.3], [1, 0.58, 0.12], [1, 0.4, 0.04]] as const

/** Ce qu'il faut de sa peau pour copier un membre : ses sommets, et les os qui les portent. */
interface Morceau {
  readonly sommets: readonly number[]
  readonly triangles: readonly number[]
}

/** Des copies à plat de sa jambe ou de son bras, laissées là où il vient de passer : on en voit plusieurs à la fois. */
export class Copies {
  private readonly morceaux = new Map<string, Morceau>()
  private readonly copies: { readonly changer: (forme: THREE.BufferGeometry | null) => void; readonly uPart: { value: number }; readonly uTeinte: { value: THREE.Vector3 }; age: number }[]
  private suivante = 0
  private depuis = Infinity

  constructor(loge: Loge, private readonly corps: Perso) {
    this.copies = Array.from({ length: COMBIEN }, () => {
      const [uPart, uTeinte] = [{ value: 0 }, { value: new THREE.Vector3() }]
      const [uniformes, faces] = [{ uPart, uTeinte }, { side: THREE.DoubleSide }]
      return { changer: loge.ajouter({ aplats: materiau(SOMMETS, [COPIE, COULEURS], uniformes, faces), encre: materiau(SOMMETS, [COPIE, ENCRE, ENCRE_DE_COPIE], uniformes, faces) }), uPart, uTeinte, age: Infinity }
    })
  }

  oublier(): void {
    for (const copie of this.copies) this.effacer(copie)
    this.depuis = Infinity
  }

  /** `racine` : l'os d'où part le membre, ou null s'il n'en laisse pas. Il doit être à sa vraie taille. */
  avancer(racine: string | null, force: number, dt: number): void {
    for (const copie of this.copies) {
      if (copie.age === Infinity) continue
      copie.age += dt
      copie.uPart.value = 1 - copie.age / (RESTE * force)
      if (copie.uPart.value <= 0) this.effacer(copie)
    }
    this.depuis += dt
    if (!racine || force <= 0) {
      this.suivante = 0
      return
    }
    if (this.depuis < TOUS_LES * 0.99 || this.suivante >= COMBIEN) return
    this.depuis = 0
    const copie = this.copies[this.suivante]!
    copie.uTeinte.value.fromArray(TONS[this.suivante]!)
    copie.changer(this.figer(racine))
    copie.age = 0
    copie.uPart.value = 1
    this.suivante++
  }

  private effacer(copie: (typeof this.copies)[number]): void {
    if (copie.age === Infinity) return
    copie.age = Infinity
    copie.changer(null)
  }

  /** Sa peau, là où elle est à cet instant. */
  private figer(racine: string): THREE.BufferGeometry {
    const { sommets, triangles } = this.morceau(racine)
    const { bones, boneInverses } = this.os
    const [places, os, poids] = ['position', 'skinIndex', 'skinWeight'].map((nom) => this.corps.pleins.getAttribute(nom)) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute]
    const matrices = new Map<number, THREE.Matrix4>()
    const positions = new Float32Array(sommets.length * 3)
    sommets.forEach((i, rang) => {
      SOMME.set(0, 0, 0)
      for (let k = 0; k < 4; k++) {
        const part = poids.getComponent(i, k)
        if (part === 0) continue
        const n = os.getComponent(i, k)
        let matrice = matrices.get(n)
        if (!matrice) matrices.set(n, (matrice = new THREE.Matrix4().multiplyMatrices(bones[n]!.matrixWorld, boneInverses[n]!)))
        SOMME.addScaledVector(ICI.fromBufferAttribute(places, i).applyMatrix4(matrice), part)
      }
      SOMME.toArray(positions, rang * 3)
    })
    return new THREE.BufferGeometry().setAttribute('position_', attributVif(positions, 3)).setIndex(triangles as number[])
  }

  private get os(): THREE.Skeleton {
    return (this.squelette ??= this.corps.objet(this.corps.pleins, new THREE.Material()).skeleton)
  }
  private squelette?: THREE.Skeleton

  /** Les triangles que porte surtout cet os, ou un de ceux qui en partent. */
  private morceau(racine: string): Morceau {
    const deja = this.morceaux.get(racine)
    if (deja) return deja
    const siens = new Set<number>()
    const { bones } = this.os
    this.corps.os(racine).traverse((un) => siens.add(bones.indexOf(un as THREE.Bone)))
    const [os, poids] = [this.corps.pleins.getAttribute('skinIndex'), this.corps.pleins.getAttribute('skinWeight')]
    const index = this.corps.pleins.getIndex()!
    const aLui = (i: number): boolean => {
      let part = 0
      for (let k = 0; k < 4; k++) if (siens.has(os.getComponent(i, k))) part += poids.getComponent(i, k)
      return part > 0.5
    }
    const [rangs, triangles] = [new Map<number, number>(), [] as number[]]
    const { count } = this.corps.pleins.drawRange
    for (let t = 0; t + 2 < Math.min(index.count, count); t += 3) {
      const trois = [index.getX(t), index.getX(t + 1), index.getX(t + 2)]
      if (!trois.every(aLui)) continue
      for (const i of trois) {
        if (!rangs.has(i)) rangs.set(i, rangs.size)
        triangles.push(rangs.get(i)!)
      }
    }
    const morceau = { sommets: [...rangs.keys()], triangles }
    this.morceaux.set(racine, morceau)
    return morceau
  }
}

const [SOMME, ICI] = [new THREE.Vector3(), new THREE.Vector3()]
