import type { Jeu as JeuCommun } from '../../../simulation/jeu'
import type { Mouvement as MouvementCommun } from '../../../simulation/mouvements/contrat'
import type { EvenementDuPremier } from './evenements'
import type { Premier } from './premier'

/** La partie quand c'est lui qu'on joue : `jeu.pouvoirs` est `Premier`, et ses événements passent aussi. */
export type Jeu = JeuCommun<Premier, EvenementDuPremier>

/** Un mouvement à lui. */
export interface Mouvement extends MouvementCommun<Jeu> {
  /** Il s'y change en encre, avec Maj. */
  readonly encre?: true
  /** Il y redevient lui-même, même si Maj reste gardé. */
  readonly sec?: true
}
