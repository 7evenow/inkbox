import * as THREE from 'three'
import type { Perso } from '../perso'

/** Le reflet des persos sur le sol mouillé : un vrai miroir posé sous leurs pieds, et non ce que l'image montre déjà. */
export interface Reflechi {
  readonly perso: Perso
  /** Ses deux objets de l'image : le corps, puis les motifs posés dessus. */
  readonly pleins: THREE.Mesh
  readonly motifs: THREE.Mesh
}

/** La hauteur et la pente du sol sous un point, sans dépasser `sous`. */
export type SolSous = (x: number, z: number, sous: number) => { readonly hauteur: number; readonly penteX: number; readonly penteZ: number } | null

/** Au plus autant de persos se reflètent, les plus près d'abord, et aucun plus loin que ça, en mètres. */
export const PIEDS = 12
const PORTEE = 45

export class Miroir {
  /** Sa couleur brute et sa distance, en petit, retournées de gauche à droite (voir `placer`). */
  readonly cible = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
  })
  /** Où se tiennent ceux qui s'y reflètent. */
  readonly pieds = Array.from({ length: PIEDS }, () => new THREE.Vector3())
  nombre = 0

  private readonly camera = new THREE.PerspectiveCamera()
  private readonly retourner = new THREE.Matrix4().makeScale(-1, 1, 1)
  private readonly plan = new THREE.Matrix4()
  private readonly normale = new THREE.Vector3()
  private readonly tete = new THREE.Vector3()
  private readonly oeil = new THREE.Vector3()

  constructor() {
    this.camera.matrixAutoUpdate = false
    this.camera.matrixWorldAutoUpdate = false
  }

  rendre(webgl: THREE.WebGLRenderer, reflechis: Iterable<Reflechi>, oeil: THREE.PerspectiveCamera, sol?: SolSous): void {
    this.oeil.setFromMatrixPosition(oeil.matrixWorld)
    const proches = [...reflechis]
      .filter(({ perso, pleins }) => perso.visible && pleins.visible)
      .map((reflechi) => ({ reflechi, loin: reflechi.perso.place.position.distanceTo(this.oeil) }))
      .filter(({ loin }) => loin < PORTEE)
      .sort((a, b) => a.loin - b.loin)
      .slice(0, PIEDS)
    this.nombre = proches.length
    webgl.setRenderTarget(this.cible)
    webgl.clear()
    proches.forEach(({ reflechi: { perso, pleins, motifs } }, i) => {
      this.placer(oeil, perso, sol, this.pieds[i]!)
      webgl.render(pleins, this.camera)
      if (motifs.visible) webgl.render(motifs, this.camera)
    })
  }

  /**
   * La caméra qui voit ce perso à l'envers sous ses pieds : celle du jeu, retournée par le plan du sol.
   * Le miroir inverse le sens des faces ; on retourne aussi l'image de gauche à droite pour le remettre à l'endroit.
   */
  private placer(oeil: THREE.PerspectiveCamera, perso: Perso, sol: SolSous | undefined, pied: THREE.Vector3): void {
    const { camera, normale: n } = this
    // Sous sa tête, et pas sous sa place : une scène ou un coup peuvent l'en éloigner.
    if (perso.tete) perso.tete.getWorldPosition(this.tete)
    else this.tete.copy(perso.place.position).y += 1
    const dessous = sol?.(this.tete.x, this.tete.z, this.tete.y)
    pied.set(this.tete.x, dessous?.hauteur ?? perso.place.position.y, this.tete.z)
    n.set(-(dessous?.penteX ?? 0), 1, -(dessous?.penteZ ?? 0)).normalize()
    const d = n.dot(pied)
    this.plan.set(
      1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 2 * n.x * d,
      -2 * n.y * n.x, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 2 * n.y * d,
      -2 * n.z * n.x, -2 * n.z * n.y, 1 - 2 * n.z * n.z, 2 * n.z * d,
      0, 0, 0, 1,
    )
    camera.matrixWorld.multiplyMatrices(this.plan, oeil.matrixWorld)
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
    camera.projectionMatrix.multiplyMatrices(this.retourner, oeil.projectionMatrix)
  }
}
