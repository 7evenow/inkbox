import type * as THREE from 'three'
import type { Eclair } from '../affichage/rendu'

/** Une cinématique, vue de la partie : elle joue, et la partie attend. */
export interface Scene {
  /** La scène est à l'image : le jeu peut cacher ce qu'il montre d'habitude. */
  readonly tourne: boolean
  readonly commencee: boolean
  readonly finie: boolean
  /** Le milieu de ce qui se joue, pour l'éclairage et les ombres. */
  readonly milieu: THREE.Vector3
  /** Ce qu'elle fait à toute l'image, le temps d'un choc. */
  readonly eclair?: Eclair
  /** Le joueur veut reprendre la main. */
  passer(): void
  /** Va droit à cet instant de la scène : pour la regarder image par image. */
  sauter(temps: number): void
  avancer(dt: number, oeil: THREE.PerspectiveCamera): void
  fermer(): void
}
