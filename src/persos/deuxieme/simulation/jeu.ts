import type { Jeu as JeuCommun } from '../../../simulation/jeu'
import type { Mouvement as MouvementCommun } from '../../../simulation/mouvements/contrat'
import type { Deuxieme } from './deuxieme'
import type { EvenementDuDeuxieme } from './evenements'

/** La partie quand c'est elle qu'on joue : ses pouvoirs, et ce qui n'arrive qu'à elle. */
export type Jeu = JeuCommun<Deuxieme, EvenementDuDeuxieme>
export type Mouvement = MouvementCommun<Jeu>
