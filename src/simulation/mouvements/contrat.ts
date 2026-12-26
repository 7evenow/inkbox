import type { Jeu } from '../jeu'

/** Ce que chaque mouvement doit savoir faire. `J` : la partie telle qu'il la voit. Ceux d'un perso y trouvent ses pouvoirs à lui. */
export interface Mouvement<J extends Jeu = Jeu> {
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
  /** Une prise ou un obstacle : il rend le second saut, et ce qu'un perso y gagne en plus. */
  readonly rend?: true
  /** Il se sert d'un mur : `appui` dit lequel. Le même mur, deux fois de suite, ne rend pas le second saut. */
  readonly mur?: true
  /** Il est en l'air sans rien toucher : c'est encore le même saut. Voir `Mesures`. */
  readonly vol?: true
  /** Aucun coup ne le touche. */
  readonly intouchable?: true
  peutCommencer(jeu: J): boolean
  commencer(jeu: J): void
  /** Appelé quand un autre prend sa place, quel qu'il soit. */
  finir?(jeu: J): void
  /** Avance d'un pas. Renvoie le nom du mouvement suivant, ou null pour continuer. */
  avancer(jeu: J, dt: number): string | null
}
