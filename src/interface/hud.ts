import type { Signal } from '../simulation/evenements'

/** Ce qu'un perso affiche par-dessus l'image : ses jauges, ses marques. Il l'écrit dans la page à la place qu'on lui donne, et nulle part ailleurs. */
export interface Hud {
  /** Quelque chose vient d'arriver. */
  reagir(evenement: Signal): void
  /** À chaque image, une fois la caméra en place. `dt` : le temps du joueur, en secondes. */
  montrer(dt: number): void
}
