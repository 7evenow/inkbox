import * as THREE from 'three'
import type { Matiere } from '../ville/elements'
import { numeroDeMatiere } from './palette'
import type { Rendu } from './rendu'

/** Ce qui ne change pas d'une image à l'autre : la matière d'un sommet, et le numéro qui lui donne son contour à l'encre. */
interface Detail {
  matiere: Matiere
  numero: number
  /** Sa place sur la surface, en mètres, pour y coller la trame. */
  surface?: readonly [number, number]
}

/** Une forme dont les sommets bougent à chaque image, dessinée comme le décor. */
export class FormeVive {
  readonly positions: Float32Array
  readonly normales: Float32Array
  private readonly forme = new THREE.BufferGeometry()

  constructor(rendu: Rendu, sommets: number, triangles: number[], detail: (sommet: number) => Detail) {
    this.positions = new Float32Array(sommets * 3)
    this.normales = new Float32Array(sommets * 3)
    const surfaces = new Float32Array(sommets * 2)
    const details = new Float32Array(sommets * 4)
    for (let i = 0; i < sommets; i++) {
      const { matiere, numero, surface = [0, 0] } = detail(i)
      surfaces.set(surface, i * 2)
      details.set([numeroDeMatiere(matiere), numero, 0, 0], i * 4)
    }
    this.forme.setAttribute('position', new THREE.BufferAttribute(this.positions, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('normal', new THREE.BufferAttribute(this.normales, 3).setUsage(THREE.DynamicDrawUsage))
    this.forme.setAttribute('surface', new THREE.BufferAttribute(surfaces, 2))
    const groupe = new THREE.InterleavedBuffer(details, 4)
    for (const [i, nom] of ['matiere', 'numero', 'fenetres', 'loin'].entries()) {
      this.forme.setAttribute(nom, new THREE.InterleavedBufferAttribute(groupe, 1, i))
    }
    this.forme.setIndex(triangles)
    this.montrer(0)
    rendu.ajouter()(this.forme)
  }

  /** Dessine les premiers triangles, avec leurs sommets du moment. `normales` : elles ont changé aussi. */
  montrer(triangles: number, normales = false): void {
    this.forme.setDrawRange(0, triangles * 3)
    if (triangles === 0) return
    this.forme.attributes.position!.needsUpdate = true
    if (normales) this.forme.attributes.normal!.needsUpdate = true
  }
}
