import * as THREE from 'three'
import type { Perso } from '../affichage/perso'

/** La cheville d'un pied à plat est à cette hauteur : plus bas, il est posé. En mètres. */
const POSE = 0.135
/** Et à celle-ci, sa semelle touche juste le sol. */
const SEMELLE = 0.125
/** Plus loin que ça de là où il s'est posé, il suit le pas : la jambe ne s'étire pas indéfiniment. En mètres. */
const LACHE = 0.3
/** À quelle vitesse un pied levé rejoint le pas de l'animation, par seconde. */
const REJOINT = 14

interface Jambe {
  readonly os: readonly ['cuisseG' | 'cuisseD', 'molletG' | 'molletD', 'piedG' | 'piedD']
  /** Là où le pied tient au sol, ou null s'il est levé. */
  pris: THREE.Vector2 | null
  /** De combien il s'écarte de l'animation, au sol. */
  readonly ecart: THREE.Vector2
}

/**
 * Les pieds d'un acteur tiennent au sol : une fois posé, un pied ne bouge plus jusqu'à ce qu'il se lève,
 * même quand une pose se fond dans une autre, au départ d'une marche ou à l'arrêt. La jambe se plie pour le suivre.
 */
export class Appuis {
  private readonly jambes: readonly Jambe[] = [
    { os: ['cuisseG', 'molletG', 'piedG'], pris: null, ecart: new THREE.Vector2() },
    { os: ['cuisseD', 'molletD', 'piedD'], pris: null, ecart: new THREE.Vector2() },
  ]

  constructor(private readonly corps: Perso) {}

  oublier(): void {
    for (const jambe of this.jambes) {
      jambe.pris = null
      jambe.ecart.set(0, 0)
    }
  }

  /** La pose est écrite, les matrices à jour. `sol` : la hauteur du sol sous lui. */
  tenir(sol: number, dt: number): void {
    for (const jambe of this.jambes) {
      const pied = this.corps.os(jambe.os[2])
      pied.getWorldPosition(F)
      if (F.y - sol > POSE) jambe.pris = null
      else if (!jambe.pris || Math.hypot(jambe.pris.x - F.x, jambe.pris.y - F.z) > LACHE) jambe.pris = new THREE.Vector2(F.x + jambe.ecart.x, F.z + jambe.ecart.y)
      if (jambe.pris) jambe.ecart.set(jambe.pris.x - F.x, jambe.pris.y - F.z)
      else jambe.ecart.multiplyScalar(Math.exp(-REJOINT * dt))
      if (jambe.ecart.lengthSq() > 4e-6) this.plier(jambe, VISE.set(F.x + jambe.ecart.x, F.y, F.z + jambe.ecart.y))
    }
  }

  /**
   * Accroupi, un squelette aux jambes plus courtes que celles des mouvements garde ses deux pieds en l'air : ses jambes se
   * déplient jusqu'à ce que le plus bas touche le sol. L'autre garde sa hauteur au-dessus de lui.
   */
  coller(sol: number): void {
    const trop = Math.min(...this.jambes.map((jambe) => this.corps.os(jambe.os[2]).getWorldPosition(F).y)) - sol - SEMELLE
    if (trop < 0.005) return
    for (const jambe of this.jambes) {
      this.corps.os(jambe.os[2]).getWorldPosition(F)
      this.plier(jambe, VISE.set(F.x, F.y - trop, F.z))
    }
  }

  /** Amène la cheville sur ce point : le genou se plie juste ce qu'il faut, puis la cuisse vise. Le pied garde son orientation. */
  private plier({ os: [cuisse, mollet, pied] }: Jambe, vise: THREE.Vector3): void {
    const [haut, bas, bout] = [this.corps.os(cuisse), this.corps.os(mollet), this.corps.os(pied)]
    haut.getWorldPosition(H)
    bas.getWorldPosition(K)
    bout.getWorldPosition(F)
    bout.getWorldQuaternion(A_PLAT)
    U.subVectors(H, K)
    V.subVectors(F, K)
    const [l1, l2] = [U.length(), V.length()]
    const d = Math.min(l1 + l2 - 1e-3, Math.max(Math.abs(l1 - l2) + 1e-3, H.distanceTo(vise)))
    AXE.crossVectors(U, V)
    if (AXE.lengthSq() < 1e-8) return
    const plie = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2))))
    tourner(bas, TOUR.setFromAxisAngle(AXE.normalize(), plie - U.angleTo(V)))
    bas.updateWorldMatrix(false, true)
    bout.getWorldPosition(F)
    tourner(haut, TOUR.setFromUnitVectors(U.subVectors(F, H).normalize(), V.subVectors(vise, H).normalize()))
    haut.updateWorldMatrix(false, true)
    bout.parent!.getWorldQuaternion(PARENT)
    bout.quaternion.copy(PARENT.invert().multiply(A_PLAT))
    bout.updateWorldMatrix(false, true)
  }
}

/** Tourne un os d'une rotation donnée dans le monde. */
function tourner(os: THREE.Object3D, rotation: THREE.Quaternion): void {
  os.parent!.updateWorldMatrix(true, false)
  os.parent!.getWorldQuaternion(PARENT)
  os.quaternion.premultiply(PARENT).premultiply(rotation).premultiply(PARENT.invert())
}

const [H, K, F, U, V, AXE, VISE] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
const [TOUR, PARENT, A_PLAT] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]
