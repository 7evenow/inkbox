/**
 * La ville est une liste d'éléments : des données, pas du dessin.
 * Les collisions et l'affichage lisent la même liste.
 *
 * Repère : x vers la gauche quand on regarde vers +z, y vers le haut, en mètres.
 */

export type Matiere =
  | 'sol'
  | 'mur'
  | 'beton'
  | 'corail'
  | 'jaune'
  | 'violet'
  | 'encre'
  | 'immeuble'
  | 'grillage'

interface Commun {
  /** Centre de la base. */
  x: number
  y: number
  z: number
  /** Rotation autour de la verticale, en degrés. */
  cap?: number
  matiere: Matiere
  /**
   * `decor` : dessiné mais traversable. `invisible` : solide mais jamais dessiné.
   * `limite` : le bord du terrain, invisible lui aussi. On ne peut ni y courir, ni y grimper, ni s'y tenir.
   */
  role?: 'decor' | 'invisible' | 'limite'
  /** Trop mince pour gêner la caméra, qui passe au travers. */
  fin?: boolean
}

export interface Boite extends Commun {
  forme: 'boite'
  largeur: number
  hauteur: number
  profondeur: number
}

/** Un coin qui monte de l'arrière (-z) vers l'avant (+z). */
export interface Pente extends Commun {
  forme: 'pente'
  largeur: number
  hauteur: number
  profondeur: number
}

export interface Cylindre extends Commun {
  forme: 'cylindre'
  rayon: number
  hauteur: number
  /**
   * `poteau` : en l'air, il l'attrape et tourne autour.
   * `gouttiere` : posée contre un mur, il y grimpe. Son `cap` dit vers où le mur est tourné.
   */
  prise?: 'poteau' | 'gouttiere'
}

/** Un tube horizontal, posé en travers quand `cap` vaut 0. En l'air, il s'y suspend. Il ne gêne jamais le passage. */
export interface Barre extends Commun {
  forme: 'barre'
  longueur: number
  rayon: number
}

export type Element = Boite | Pente | Cylindre | Barre

/** Un texte, un trait ou un dessin peint sur une surface. */
export interface Peinture {
  motif: 'texte' | 'trait' | 'fleche' | 'fresque'
  texte?: string
  /** Centre du dessin. */
  x: number
  y: number
  z: number
  /** Hauteur du dessin, en mètres. */
  taille: number
  /** Longueur, pour un trait. Les autres motifs gardent leurs proportions. */
  longueur?: number
  /** Sur un mur : direction vers laquelle il est tourné. Au sol : direction du haut du texte. En degrés. */
  cap: number
  auSol?: boolean
  /** Penche le dessin sur sa surface, en degrés. */
  penche?: number
  matiere: Matiere
}

/** Un endroit où le poser, et la direction où il regarde, en degrés. */
export interface Place {
  x: number
  y: number
  z: number
  cap: number
}

/** Un adversaire à sa place. Ceux d'un même groupe se battent ensemble. */
export interface Mannequin extends Place {
  groupe?: number
}

/** S'il tombe dans le vide après être passé à moins de `rayon` mètres d'ici, c'est là qu'il réapparaît. */
export interface Reprise extends Place {
  rayon: number
  /** De combien il peut tomber avant d'y revenir, si ce n'est pas le fond de la ville : une hauteur. */
  fond?: number
}

export interface Ville {
  nom: string
  elements: Element[]
  peintures: Peinture[]
  depart: Place
  reprises?: Reprise[]
  /** Le retour au départ le ramène ici s'il est au-delà de ce z. */
  departs?: (Place & { audela: number })[]
  /** Là où l'attendent des mannequins d'encre pour s'entraîner. */
  mannequins?: Mannequin[]
  /** En dessous de cette hauteur, il est tombé dans le vide. */
  fond: number
  /** La hauteur où la rue commence à se perdre dans la brume. */
  brume: number
}
