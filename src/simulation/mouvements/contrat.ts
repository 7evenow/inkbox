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
  /** Un pouvoir : il interrompt même un mouvement qui tient. */
  readonly coupe?: true
  /** Une prise ou un obstacle : il rend de l'encre, et le second saut. */
  readonly rend?: true
  /** Il se sert d'un mur : `appui` dit lequel. Le même mur, deux fois de suite, ne rend pas le second saut. */
  readonly mur?: true
  /** Il y redevient lui-même, même si Maj reste gardé. */
  readonly sec?: true
  /** Aucun coup ne le touche. */
  readonly intouchable?: true
  /** Il s'y change en encre, avec Maj. */
  readonly encre?: true
  peutCommencer(jeu: Jeu): boolean
  commencer(jeu: Jeu): void
  /** Appelé quand un autre prend sa place, quel qu'il soit. */
  finir?(jeu: Jeu): void
  /** Avance d'un pas. Renvoie le nom du mouvement suivant, ou null pour continuer. */
  avancer(jeu: Jeu, dt: number): string | null
}
