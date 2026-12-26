import type { Evenement as EvenementCommun } from '../../../simulation/evenements'
import type { NomDeCoup } from './combat/coups'
import type { Forme } from './combat/formes'
import type { Ralenti } from './combat/partition'

export type GenreDeGrappin = 'accrochée' | 'lâchée' | 'ratée' | 'pas prête'

/** Tout ce qui peut arriver quand c'est lui qu'on joue. */
export type Evenement = EvenementCommun | EvenementDuPremier

/** Ce qui n'arrive qu'à lui : ses pouvoirs, ses coups, et ce que ses finishers font aux autres. */
export type EvenementDuPremier =
  /** Tombé de trop haut, ses jambes éclatent en encre. Elles se refont ensuite. */
  | { nom: 'jambes brisées' }
  | { nom: 'dash' }
  /** Il se change en encre pour courir, puis redevient lui-même. */
  | { nom: 'course d’encre'; genre: 'départ' | 'mur' | 'envol' | 'fin' }
  /** Son fouet s'accroche à un bord, puis se détache. Ou bien il ne trouve rien à sa portée, ou il se reforme encore. */
  | { nom: 'fouet'; genre: GenreDeGrappin }
  /** Dans un combat, il en attire un : il l'arrache de là, puis l'autre arrive devant lui. Il va dans cette direction. `auSol` : ses pieds y touchent le sol. */
  | { nom: 'attiré'; genre: 'arraché' | 'arrivé'; auSol: boolean; x: number; y: number; z: number; dx: number; dz: number }
  /** E gardé : il tend encore, cran après cran. `force` : de 0 à 1. */
  | { nom: 'fouet tendu'; force: number }
  /** Son fouet l'envoie vers le bord. `force` : de 0 à 1, combien il l'a tendu en plus. `duSol` : il avait les pieds par terre. */
  | { nom: 'catapulte'; force: number; duSol: boolean }
  /** Il repart d'un bord, plus haut et plus vite. */
  | { nom: 'propulsion' }
  /** Un rail d'encre se dessine sous ses pieds, puis il le quitte. */
  | { nom: 'rail'; genre: 'départ' | 'fin' }
  /** Des jets d'encre partent de ses mains et le portent, puis s'arrêtent. */
  | { nom: 'planer'; genre: 'départ' | 'fin' }
  /** Le sol ou une prise lui a rendu de l'encre. */
  | { nom: 'encre' }
  /** Il demande un pouvoir, et n'a plus d'encre. */
  | { nom: 'à sec' }
  /** Il esquive. Parfaite : au dernier moment, l'autre en reste sonné, et là où son coup va passer. */
  | { nom: 'esquive'; parfaite: boolean; x: number; y: number; z: number }
  /** Il dévie le coup qui arrive, là où les deux se touchent. L'autre est dans cette direction. */
  | { nom: 'contre'; forme: Forme; x: number; y: number; z: number; dx: number; dz: number }
  /** Un coup s'arrête sur sa garde. Il allait dans cette direction. */
  | { nom: 'bloqué'; forme: Forme; dx: number; dz: number }
  /** Sa barre de finisher est pleine. Il en commence un, le combientième avec cette arme, sur celui qui est dans cette direction. Puis il est fini. */
  | { nom: 'finisher prêt' }
  | { nom: 'finisher'; forme: Forme; laquelle: number; dx: number; dz: number }
  | { nom: 'finisher fini' }
  /** Le temps ralentit un instant, comme le dit la scène. Et où est la victime. */
  | ({ nom: 'ralenti'; x: number; y: number; z: number } & Ralenti)
  /** Il en demande un, sans barre pleine ou sans personne à portée. */
  | { nom: 'finisher refusé' }
  /** Il donne un coup, puis le coup touche quelqu'un, dans cette direction. `rang` : la combientième touche d'une rafale. `regle` : dans une scène, réglée d'avance. */
  | { nom: 'coup'; coup: NomDeCoup; regle?: true }
  | { nom: 'touché'; coup: NomDeCoup; fort: boolean; rang: number; dx: number; dz: number }
  /** L'autre a paré. `casse` : le coup gardé vient d'ouvrir sa garde. */
  | { nom: 'paré'; coup: NomDeCoup; casse: boolean; dx: number; dz: number }
  /** Son corps change : une lame, des tentacules, ou lui-même. `enFrappant` : dans le mouvement d'un coup. */
  | { nom: 'forme'; forme: Forme; enFrappant: boolean }
  /** Touche gardée : son coup lourd est chargé à fond. Puis il le lâche, à fond ou non. */
  | { nom: 'chargé' }
  | { nom: 'lâché'; coup: NomDeCoup; plein: boolean }
  /** Sa lame tombe, sans personne dessous. */
  | { nom: 'sol fendu' }
  /** Son encre s'étale au sol, autour de lui. Puis son arme en sort, sous quelqu'un. */
  | { nom: 'flaque'; x: number; y: number; z: number }
  | { nom: 'jaillit'; forme: Forme; x: number; y: number; z: number }
  /** Il plonge dans son encre au sol, puis il en sort. */
  | { nom: 'plongeon'; sort: boolean; x: number; y: number; z: number }
  /** Il s'est laissé tomber : le sol éclate sous lui, et tout le monde vole jusqu'à cette distance. */
  | { nom: 'sol écrasé'; coup: NomDeCoup; x: number; y: number; z: number; rayon: number }
  /** Ce qu'il a envoyé devant lui s'écrase contre un mur, tourné vers `nx`, `nz`. */
  | { nom: 'onde arrêtée'; x: number; y: number; z: number; nx: number; nz: number }
  /** Un finisher déchire un mannequin en deux à la taille : le haut de son corps part vers là. */
  | { nom: 'mannequin déchiré'; x: number; y: number; z: number; dx: number; dz: number }
  /** Un poing géant se referme sur un mannequin : il éclate. */
  | { nom: 'mannequin broyé'; x: number; y: number; z: number }
  /** Un poing géant envoie un mannequin dans cette direction, comme un boulet de canon. */
  | { nom: 'mannequin envoyé'; x: number; y: number; z: number; dx: number; dz: number }
