import * as THREE from 'three'
import type { Perso } from '../../../affichage/perso'

export type Main = 'G' | 'D'

/** Un de ses bras, pour en faire partir l'encre. `creux` : la distance du poignet au creux de sa main, en mètres. */
export class Bras {
  /** Le creux de sa main, et la direction de son avant-bras, du coude vers les doigts. */
  readonly paume = new THREE.Vector3()
  readonly sens = new THREE.Vector3()
  private readonly poignet: THREE.Object3D
  private readonly coude: THREE.Object3D

  constructor(
    perso: Perso,
    readonly main: Main,
    private readonly creux: number,
  ) {
    this.poignet = perso.os(`main${main}`)
    this.coude = perso.os(`avantbras${main}`)
  }

  /** À appeler une fois sa pose choisie. */
  suivre(): void {
    this.paume.setFromMatrixPosition(this.poignet.matrixWorld)
    this.sens.setFromMatrixPosition(this.coude.matrixWorld).subVectors(this.paume, this.sens).normalize()
    this.paume.addScaledVector(this.sens, this.creux)
  }
}
