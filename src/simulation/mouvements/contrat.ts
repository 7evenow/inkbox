import type { Jeu } from '../jeu'

/** Ce que chaque mouvement doit savoir faire. */
export interface Mouvement {
  readonly nom: string
  peutCommencer(jeu: Jeu): boolean
  commencer(jeu: Jeu): void
  /** Avance d'un pas. Renvoie le nom du mouvement suivant, ou null pour continuer. */
  avancer(jeu: Jeu, dt: number): string | null
}
