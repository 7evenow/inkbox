import type { Evenement as EvenementDeLaBase } from '../../../simulation/evenements'

/** Ce que fait une explosion : la lancer, la relancer en plein vol, ou d'un bord, la faire partir ou avancer en charge, monter un mur, l'en faire repartir d'un pied, l'envoyer en l'air au bout, la porter en vol, ou la faire décoller. */
export type GenreDExplosion = 'propulsion' | 'relance' | 'rebond' | 'départ' | 'charge' | 'mur' | 'appui' | 'bout' | 'vol' | 'super saut'

/** Une explosion la pousse. */
interface Explosion {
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

/** Ce qui n'arrive qu'à elle. `rien à exploser` : pas encore prête, ou pas de bord et plus d'explosion d'avance. */
export type EvenementDuDeuxieme = Explosion | { nom: 'rien à exploser' }

export type Evenement = EvenementDeLaBase | EvenementDuDeuxieme
