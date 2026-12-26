import type { Jeu as JeuCommun } from '../../../src/simulation/jeu'
import type { Mouvement as MouvementCommun } from '../../../src/simulation/mouvements/contrat'
import type { EvenementDEssai } from './evenements'
import type { PouvoirsDEssai } from './pouvoirs'

/** La partie quand c'est lui qu'on joue : `jeu.pouvoirs` est `PouvoirsDEssai`, et ses événements passent aussi. */
export type Jeu = JeuCommun<PouvoirsDEssai, EvenementDEssai>
export type Mouvement = MouvementCommun<Jeu>
