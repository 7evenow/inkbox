import type { Evenement as EvenementDeLaBase } from '../../../simulation/evenements'

/** Ce que fait une explosion : la lancer, la faire partir ou avancer en charge, monter un mur, l'en faire repartir d'un pied, la porter en vol, ou la faire décoller. */
export type GenreDExplosion = 'propulsion' | 'départ' | 'charge' | 'mur' | 'appui' | 'vol' | 'super saut'

/** Ce qui n'arrive qu'à elle. */
export interface EvenementDuDeuxieme {
  nom: 'explosion'
  genre: GenreDExplosion
  /** Là où l'explosion la pousse, de longueur 1. Le souffle part à l'opposé. */
  dx: number
  dy: number
  dz: number
  /** De quelle main : 1 la gauche, -1 la droite, 0 les deux. */
  main: -1 | 0 | 1
  /** De 0 à 1. */
  force: number
  /** De combien elle change de direction, en radians : positif vers sa gauche. */
  tour: number
}

export type Evenement = EvenementDeLaBase | EvenementDuDeuxieme
