import type { Jeu } from '../jeu'

/** Ce que chaque mouvement doit savoir faire. */
export interface Mouvement {
  readonly nom: string
  /** Il se fait petit, et passe sous les obstacles. C'est à lui de vérifier la place avant de se relever. */
  readonly bas?: true
  /**
   * Il tient quelque chose, ou suit un chemin : aucun autre mouvement ne l'interrompt, c'est lui qui passe la main.
   * Une chute commencée avant est oubliée.
   */
  readonly tient?: true
  peutCommencer(jeu: Jeu): boolean
  commencer(jeu: Jeu): void
  /** Avance d'un pas. Renvoie le nom du mouvement suivant, ou null pour continuer. */
  avancer(jeu: Jeu, dt: number): string | null
}
