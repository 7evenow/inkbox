import type * as THREE from 'three'
import type { Signal } from '../simulation/evenements'
import type { Terrain } from '../simulation/terrain'
import type { Son } from '../son/son'
import type { Loge } from './loge'
import type { Perso } from './perso'

/**
 * Les pouvoirs d'un perso dans une cinématique. Le scénario dit quand, chaque perso dit comment, dans son dossier (`figurant` de sa fiche).
 * La scène ne connaît que des mots : `signal('forme', { forme: 'lame' })`. Un signal qu'un perso ne comprend pas est passé.
 */
export interface OutilsDeScene {
  readonly loge: Loge
  readonly terrain: Terrain
  readonly son: Son
  /** Secoue l'image, de 0 à 1. */
  secouer(force: number): void
}

/** Ce qu'un signal peut dire. Chacun prend ce dont il a besoin. */
export interface Signe {
  readonly ou?: THREE.Vector3
  readonly vers?: THREE.Vector3
  readonly force?: number
  readonly nombre?: number
  /** Le nom de la forme, du genre d'explosion, ou de la main. */
  readonly genre?: string
  /** Un bruit à faire : un évènement comme le jeu en envoie à ses sons. */
  readonly son?: Signal & Record<string, unknown>
}

/** Où en est celui qui joue, à cette image. */
export interface Instant {
  readonly anim: string
  /** De 0 à 1 dans l'animation. */
  readonly place: number
  /** Ce que font ses armes, quand ce n'est pas ce que dit son corps : une animation et son moment. */
  readonly bras: { readonly anim: string; readonly place: number } | null
  /** Ce qu'ils visent : un point, et son axe, des pieds à la tête. */
  readonly cible: { readonly vise: THREE.Vector3; readonly debout: THREE.Vector3 } | null
  /** La hauteur du sol sous lui. */
  readonly sol: number
  readonly oeil: THREE.PerspectiveCamera
  /** Le temps de la scène écoulé depuis l'image d'avant, en secondes : au ralenti, il est plus court. */
  readonly dt: number
}

export interface EffetsDeScene {
  signal(nom: string, signe: Signe): void
  /** Une fois sa pose choisie. */
  avancer(instant: Instant): void
  fermer(): void
}

export type FaireLesEffets = (outils: OutilsDeScene, corps: Perso) => EffetsDeScene
