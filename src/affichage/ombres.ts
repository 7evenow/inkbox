import * as THREE from 'three'

/** De l'espace de la caméra (-1 à 1) à celui d'une image (0 à 1). */
export const VERS_IMAGE = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)

/** Ce que voit le soleil : la distance du premier objet dans chaque direction. */
export class CarteOmbre {
  readonly cible: THREE.WebGLRenderTarget
  /** Passe d'un point de la ville à sa place dans la carte. */
  readonly versCarte = new THREE.Matrix4()
  private readonly camera: THREE.OrthographicCamera

  /**
   * `demi` : moitié de la largeur couverte, en mètres.
   * `recul` : distance couverte devant et derrière le centre.
   */
  constructor(
    taille: number,
    demi: number,
    readonly recul: number,
  ) {
    const profondeur = new THREE.DepthTexture(taille, taille, THREE.UnsignedIntType)
    profondeur.compareFunction = THREE.LessEqualCompare
    profondeur.minFilter = profondeur.magFilter = THREE.LinearFilter
    this.cible = new THREE.WebGLRenderTarget(taille, taille, {
      format: THREE.RedFormat,
      type: THREE.FloatType,
      depthTexture: profondeur,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
    })
    this.camera = new THREE.OrthographicCamera(-demi, demi, demi, -demi, 0, 2 * recul)
  }

  /** Change la moitié de la largeur couverte, en mètres. */
  couvrir(demi: number): void {
    const { camera } = this
    if (camera.right === demi) return
    camera.left = camera.bottom = -demi
    camera.right = camera.top = demi
    camera.updateProjectionMatrix()
  }

  get texture(): THREE.DepthTexture {
    return this.cible.depthTexture!
  }

  /** Les mêmes distances, à lire telles quelles : une ombre douce cherche ce qui la porte. */
  get distances(): THREE.Texture {
    return this.cible.texture
  }

  /** La moitié de la largeur couverte, en mètres. */
  get demi(): number {
    return this.camera.right
  }

  rendre(rendu: THREE.WebGLRenderer, scene: THREE.Scene, centre: THREE.Vector3, soleil: THREE.Vector3): void {
    this.camera.position.copy(centre).addScaledVector(soleil, this.recul)
    this.camera.lookAt(centre)
    this.camera.updateMatrixWorld()
    this.versCarte.copy(VERS_IMAGE).multiply(this.camera.projectionMatrix).multiply(this.camera.matrixWorldInverse)
    rendu.setRenderTarget(this.cible)
    rendu.clear()
    rendu.render(scene, this.camera)
  }
}
