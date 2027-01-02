import type { Evenement as EvenementDeLaBase } from '../../../simulation/evenements'
import type { Attaque, Coup } from './combat/coups'
import type { Ralenti } from './combat/partition'
import type { PouvoirL1 } from './combat/pouvoirs-l1'

/** Ce que fait une explosion : la lancer, la relancer en plein vol, la dévier d'une seule main, la relancer d'un bord, la faire partir, freiner ou avancer en charge, monter un mur, l'en faire repartir d'un pied, l'envoyer en l'air au bout, la porter en vol, la faire décoller, la jeter sur quelqu'un, ou donner toute leur force à ses coups : en l'air au bout du poing, dans son dos, dans le sol sous ses poings ou son talon, ou dans un mur. Et l'arracher du sol, une paume collée dessus, partir à bout portant, ou entre ses deux paumes. La jeter hors d'un coup, ou éclater sous sa main posée sur un crâne. Et dans ses coups de grâce, tout lâcher d'un seul coup à bout portant, ouvrir le sol sous l'autre, ou éclater avec lui dans le ciel. Et avec L1, l'envoyer si vite qu'on ne la voit plus. Et contre une voiture : la freiner, l'arrêter net, ou crever son moteur. */
export type GenreDExplosion = 'propulsion' | 'main' | 'rebond' | 'départ' | 'frein' | 'charge' | 'mur' | 'appui' | 'bout' | 'vol' | 'super saut' | 'bond' | 'poing' | 'jet' | 'fracas' | 'talon' | 'encastre' | 'décolle' | 'détone' | 'claque' | 'esquive' | 'crâne' | 'canon' | 'cratère' | 'bouquet' | 'éclipse' | 'retient' | 'arrête' | 'moteur'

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
  /** Les mains d'où elle part : 1 la gauche, -1 la droite. Sans rien, celles que ce genre-là prend d'habitude. */
  mains?: readonly number[]
  /** Elle part du pied qui frappe. */
  pied?: true
  /** Elle éclate là, et non sur elle. */
  ou?: { x: number; y: number; z: number }
}

/** Ce qui n'arrive qu'à elle. `rien à exploser` : pas encore prête, ou pas de bord et plus d'explosion d'avance. */
export type EvenementDuDeuxieme =
  | Explosion
  | { nom: 'rien à exploser' }
  /** R1 est tombé : elle se ramasse, et son explosion va partir, pour la pousser par là. */
  | { nom: 'prête'; dx: number; dy: number; dz: number }
  /** Elle s'était éclipsée : la revoilà, bien plus loin. */
  | { nom: 'revoilà' }
  /** Un de ses coups part, puis il touche là, dans cette direction. `pare` : sur une garde. `leger` : un des petits coups d'avant le vrai. */
  | { nom: 'coup'; coup: Coup; aGauche: boolean }
  | { nom: 'touché'; coup: Coup; aGauche: boolean; pare: boolean; leger: boolean; x: number; y: number; z: number; dx: number; dz: number }
  /** Un coup s'arrête là, sur sa garde. Ou son geste le rencontre, et elle va le contrer avec ce coup-là. `dx`, `dz` : là où il allait, ou vers l'autre. */
  | { nom: 'bloqué'; x: number; y: number; z: number; dx: number; dz: number }
  | { nom: 'contre'; coup: Coup; aGauche: boolean; x: number; y: number; z: number; dx: number; dz: number }
  /** Elle esquive, de là. Et au tout dernier moment, le coup ne trouve que l'explosion qu'elle a laissée, là. `dx`, `dz` : là où il allait. */
  | { nom: 'esquive'; parfaite: boolean; x: number; y: number; z: number }
  | { nom: 'laissée'; x: number; y: number; z: number; dx: number; dz: number }
  /** Une explosion part de sa main, de là, dans cette direction. `gros` : la grosse, chargée de 0 à 1. `ampleur` : tant de fois plus grosse. `main` : 1 la gauche, -1 la droite, 0 elle part de là et non d'une main. */
  | { nom: 'tir'; gros: boolean; charge: number; ampleur: number; main: number; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** Une petite la lance, de son pied ou de sa paume. */
  | { nom: 'petite explosion'; ou: 'piedG' | 'piedD' | 'mainG' | 'mainD'; taille: number }
  /** Elle éclate, là. `touche` : sur quelqu'un. */
  | { nom: 'tir éclate'; gros: boolean; charge: number; rayon: number; touche: boolean; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** Un pouvoir de L1, de là où elle est : ça monte, ça claque et tout reste suspendu, puis ça part dans cette direction. */
  | { nom: 'pouvoir'; lequel: PouvoirL1; moment: 'monte' | 'claque' | 'part'; x: number; y: number; z: number; dx: number; dy: number; dz: number }
  /** Elle vrille hors d'une grosse attaque. `parfaite` : au dernier moment. */
  | { nom: 'grande esquive'; parfaite: boolean; x: number; y: number; z: number }
  /** Elle saisit le bras d'un boss, là. Puis son explosion le remonte jusqu'à lui, en `vx`, `vy`, `vz`. */
  | { nom: 'saisie retournée'; x: number; y: number; z: number }
  | { nom: 'saisie retournée éclate'; x: number; y: number; z: number; vx: number; vy: number; vz: number }
  /** Sa jauge est pleine. Elle commence un coup de grâce sur celui qui est dans cette direction : le combientième des poings, ou des pieds, et si c'est en miroir. Au milieu, le temps se suspend. Puis il est fini. */
  | { nom: 'finisher prêt' }
  | { nom: 'finisher'; avec: Attaque; laquelle: number; miroir: boolean; dx: number; dz: number }
  | ({ nom: 'ralenti' } & Ralenti)
  | { nom: 'finisher fini' }
  /** Elle en demande un, mais sa jauge n'est pas pleine, ou il n'y a personne. */
  | { nom: 'finisher refusé' }

export type Evenement = EvenementDeLaBase | EvenementDuDeuxieme
