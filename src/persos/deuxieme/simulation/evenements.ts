import type { Evenement as EvenementDeLaBase } from '../../../simulation/evenements'
import type { Coup } from './combat/coups'

/** Ce que fait une explosion : la lancer, la relancer en plein vol, la dévier d'une seule main, la relancer d'un bord, la faire partir, freiner ou avancer en charge, monter un mur, l'en faire repartir d'un pied, l'envoyer en l'air au bout, la porter en vol, la faire décoller, la jeter sur quelqu'un, ou donner toute leur force à ses coups : en l'air au bout du poing, dans son dos, dans le sol sous ses poings ou son talon, ou dans un mur. Et l'arracher du sol, une paume collée dessus, partir à bout portant, ou entre ses deux paumes. La jeter hors d'un coup, ou éclater sous sa main posée sur un crâne. */
export type GenreDExplosion = 'propulsion' | 'relance' | 'main' | 'rebond' | 'départ' | 'frein' | 'charge' | 'mur' | 'appui' | 'bout' | 'vol' | 'super saut' | 'bond' | 'poing' | 'jet' | 'fracas' | 'talon' | 'encastre' | 'décolle' | 'détone' | 'claque' | 'esquive' | 'crâne'

/** Une explosion la pousse. */
interface Explosion {
  nom: 'explosion'
  genre: GenreDExplosion
  /** Là où l'explosion la pousse, de longueur 1. Le souffle part à l'opposé. */
  dx: number
  dy: number
  dz: number
  /** De 0 à 1. */
  force: number
  /** De combien elle change de direction, en radians : positif vers sa gauche. */
  tour: number
}

/** Ce qui n'arrive qu'à elle. `rien à exploser` : pas encore prête, ou pas de bord et plus d'explosion d'avance. */
export type EvenementDuDeuxieme =
  | Explosion
  | { nom: 'rien à exploser' }
  /** Un de ses coups part, puis il touche là, dans cette direction. `pare` : sur une garde. `leger` : un des petits coups d'avant le vrai. */
  | { nom: 'coup'; coup: Coup; aGauche: boolean }
  | { nom: 'touché'; coup: Coup; aGauche: boolean; pare: boolean; leger: boolean; x: number; y: number; z: number; dx: number; dz: number }
  /** Un coup s'arrête là, sur sa garde. Ou son geste le rencontre, et elle va le contrer avec ce coup-là. `dx`, `dz` : là où il allait, ou vers l'autre. */
  | { nom: 'bloqué'; x: number; y: number; z: number; dx: number; dz: number }
  | { nom: 'contre'; coup: Coup; aGauche: boolean; x: number; y: number; z: number; dx: number; dz: number }
  /** Elle esquive, de là. Et au tout dernier moment, le coup ne trouve que l'explosion qu'elle a laissée, là. `dx`, `dz` : là où il allait. */
  | { nom: 'esquive'; parfaite: boolean; x: number; y: number; z: number }
  | { nom: 'laissée'; x: number; y: number; z: number; dx: number; dz: number }

export type Evenement = EvenementDeLaBase | EvenementDuDeuxieme
