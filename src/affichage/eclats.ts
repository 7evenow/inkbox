import * as THREE from 'three'
import type { Uniformes } from './materiau'

/** Autant de lueurs éclairent la rue en même temps. Au-delà, les plus fortes l'emportent. */
const PLACES = 4
export const DEFINES_DES_ECLATS = { ECLATS: PLACES } as const

/** Une lumière brève : une explosion, une étincelle. Sa place et sa portée en mètres, sa couleur de 0 à 1, et sa force. */
export interface Eclat {
  x: number
  y: number
  z: number
  portee: number
  couleur: readonly [number, number, number]
  /** Autour de 1. */
  force: number
}

/** Un anneau d'air tordu : sa place et son rayon en mètres, sa force de 0 à 1. */
export interface Onde {
  x: number
  y: number
  z: number
  rayon: number
  force: number
}

/**
 * Les lumières que jettent les effets sur la rue et sur ceux qui sont autour, de jour comme de nuit.
 * Elles se redemandent à chaque image : personne n'a rien à éteindre. Sans elles, rien ne se calcule.
 */
export class Eclats {
  private readonly demandes: Eclat[] = []
  /** Les anneaux d'air tordu de cette image. */
  readonly ondes: Onde[] = []
  /** De 0 à 1 : la pénombre que demande un gros pouvoir à cette image. */
  penombre = 0
  readonly uniformes = {
    /** Où elles sont, depuis la caméra, et jusqu'où elles portent. */
    uEclats: { value: Array.from({ length: PLACES }, () => new THREE.Vector4()) },
    uFeux: { value: Array.from({ length: PLACES }, () => new THREE.Vector3()) },
    uAllumes: { value: 0 },
  } satisfies Uniformes

  /** Une nouvelle image commence. */
  eteindre(): void {
    this.demandes.length = this.ondes.length = this.penombre = 0
  }

  assombrir(force: number): void {
    this.penombre = Math.max(this.penombre, Math.min(1, force))
  }

  allumer(eclat: Eclat): void {
    if (eclat.force > 0.01 && eclat.portee > 0) this.demandes.push(eclat)
  }

  placer(oeil: THREE.Vector3): void {
    const { uEclats, uFeux, uAllumes } = this.uniformes
    if (this.demandes.length > PLACES) this.demandes.sort((a, b) => b.force * b.portee - a.force * a.portee)
    uAllumes.value = Math.min(PLACES, this.demandes.length)
    for (let i = 0; i < uAllumes.value; i++) {
      const { x, y, z, portee, couleur, force } = this.demandes[i]!
      uEclats.value[i]!.set(x - oeil.x, y - oeil.y, z - oeil.z, portee)
      uFeux.value[i]!.set(...couleur).multiplyScalar(force)
    }
  }
}
