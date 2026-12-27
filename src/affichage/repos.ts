import * as THREE from 'three'

/** Un modèle au repos : où sont ses os et ses sommets, et quels os portent chaque sommet. */
export class Repos {
  private readonly position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  private readonly porteurs: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  private readonly poids: THREE.BufferAttribute | THREE.InterleavedBufferAttribute
  /** Pour chaque os, ce qui place au repos les sommets qu'il porte. */
  private readonly passages: readonly THREE.Matrix4[]
  private readonly point = new THREE.Vector3()
  private readonly part = new THREE.Vector3()

  constructor(
    sommets: THREE.BufferGeometry,
    private readonly squelette: THREE.Skeleton,
  ) {
    this.position = sommets.getAttribute('position')
    this.porteurs = sommets.getAttribute('skinIndex')
    this.poids = sommets.getAttribute('skinWeight')
    this.passages = squelette.bones.map((os, i) => new THREE.Matrix4().multiplyMatrices(os.matrixWorld, squelette.boneInverses[i]!))
  }

  os(nom: string): THREE.Vector3 {
    return new THREE.Vector3().setFromMatrixPosition(this.place(nom))
  }

  /** Où est cet os, et comment il est tourné. */
  place(nom: string): THREE.Matrix4 {
    const os = this.squelette.bones.find(({ name }) => name === nom)
    if (!os) throw new Error(`Os introuvable : ${nom}`)
    return os.matrixWorld.clone()
  }

  /** Les numéros de ces os. */
  numeros(noms: readonly string[]): ReadonlySet<number> {
    return this.numerosDe((nom) => noms.includes(nom))
  }

  numerosDe(choisir: (nom: string) => boolean): ReadonlySet<number> {
    return new Set(this.squelette.bones.flatMap(({ name }, i) => (choisir(name) ? [i] : [])))
  }

  sommet(n: number, la: THREE.Vector3): THREE.Vector3 {
    this.point.fromBufferAttribute(this.position, n)
    la.set(0, 0, 0)
    for (let k = 0; k < 4; k++) {
      const force = this.poids.getComponent(n, k)
      if (force > 0) la.addScaledVector(this.part.copy(this.point).applyMatrix4(this.passages[this.porteurs.getComponent(n, k)]!), force)
    }
    return la
  }

  /** À quel point ces os portent ce sommet, de 0 à 1. */
  portePar(n: number, os: ReadonlySet<number>): number {
    let somme = 0
    for (let k = 0; k < 4; k++) if (os.has(this.porteurs.getComponent(n, k))) somme += this.poids.getComponent(n, k)
    return somme
  }
}
