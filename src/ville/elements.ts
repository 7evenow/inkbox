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
  /** `decor` : dessiné mais traversable. `invisible` : solide mais jamais dessiné. */
  role?: 'decor' | 'invisible'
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
}

export type Element = Boite | Pente | Cylindre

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

export interface Ville {
  nom: string
  elements: Element[]
  peintures: Peinture[]
  depart: { x: number; y: number; z: number; cap: number }
  /** En dessous de cette hauteur, il est tombé hors de la ville : retour au départ. */
  fond: number
}
