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
  | 'brique'
  | 'briqueSombre'
  | 'crepi'
  | 'verre'
  | 'vitrine'
  | 'asphalte'
  | 'trottoir'
  | 'metal'
  | 'verreAuto'
  | 'vitreAuto'
  | 'bleuAuto'
  | 'rougeAuto'
  | 'orangeAuto'
  | 'grisAuto'
  | 'vertAuto'
  | 'bordeauxAuto'
  | 'cuir'
  | 'cuirSombre'
  | 'nylon'
  | 'sangle'
  | 'laiton'
  | 'billet'
  | 'neonRose'
  | 'neonCyan'
  | 'neonJaune'
  | 'neonVert'
  | 'neonRouge'
  | 'neonBlanc'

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
  /** Invisible ici, mais dessiné par quelqu'un d'autre, et haut : la caméra ne passe pas au travers. */
  masque?: boolean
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

/** Ce qu'un ennemi a dans la main. */
export type Arme = 'poings' | 'poing américain' | 'couteau' | 'batte' | 'tuyau'

/** Un adversaire à sa place. Ceux d'un même groupe se battent ensemble. */
export interface Mannequin extends Place {
  groupe?: number
  /** Quelqu'un de la bande, avec cette arme. Sans rien, c'est un mannequin d'encre. */
  arme?: Arme
  /** Il n'est nulle part, sauf quand un événement le fait surgir quelque part. */
  surgit?: 'agression' | 'braquage' | 'coin 1' | 'coin 2'
}

/** Un coin de rue que la bande tient : son milieu, et vers où est la rue, en radians. */
export interface CoinTenu {
  x: number
  z: number
  cap: number
}

/** Une vitrine sur la rue : le pied de son milieu, vers où elle est tournée, en radians, et sa largeur. */
export interface Commerce {
  x: number
  z: number
  cap: number
  large: number
}

/** S'il tombe dans le vide après être passé à moins de `rayon` mètres d'ici, c'est là qu'il réapparaît. */
export interface Reprise extends Place {
  rayon: number
  /** De combien il peut tomber avant d'y revenir, si ce n'est pas le fond de la ville : une hauteur. */
  fond?: number
}

/** Une lumière de la nuit : une enseigne, un lampadaire. */
export interface Lampe {
  x: number
  y: number
  z: number
  /** Sa couleur est celle de cette matière. */
  matiere: Matiere
  /** 1 : une enseigne ordinaire. */
  force: number
  /** Jusqu'où elle éclaire, en mètres. */
  portee: number
  /** Vers où elle éclaire, et de combien elle est tournée vers le bas, en degrés. */
  cap: number
  penche: number
}

/** Un rectangle vu d'en haut. */
export interface Zone {
  x: readonly [de: number, a: number]
  z: readonly [de: number, a: number]
}

/** Un bout de rue, d'un nœud à un autre, tout droit. */
export interface Troncon {
  de: number
  a: number
  /** Du milieu au bord de la chaussée, et la largeur de chaque trottoir. */
  chaussee: number
  trottoir: number
  /** Du milieu de la chaussée au milieu de la voie où roulent les voitures. */
  voie: number
  /** Aucune voiture n'y passe. */
  pieton?: true
}

/** Un feu, tourné vers les voitures qui arrivent : le carrefour dont il dépend, et la rue qu'il commande. */
export interface Feu {
  x: number
  z: number
  cap: number
  noeud: number
  axe: 'x' | 'z'
}

/** Les rues d'un quartier, avec ce qui y circule. */
export interface Rues {
  /** Rien n'y bouge quand il est ailleurs. */
  zone: Zone
  /** La hauteur des trottoirs. */
  haut: number
  /** Là où des rues se croisent, tournent, ou s'arrêtent dans le noir d'un porche. */
  noeuds: readonly { x: number; z: number }[]
  troncons: readonly Troncon[]
  feux: readonly Feu[]
  /** La hauteur de leurs ampoules. */
  ampoules: readonly [vert: number, orange: number, rouge: number]
  /** Combien il y en a autour de lui. */
  voitures: number
  passants: number
  /** Là où un chat peut rester coincé : sur le bord d'un toit. */
  perches: readonly { x: number; y: number; z: number }[]
  /** Ceux qu'on peut braquer. */
  commerces: readonly Commerce[]
  /** Ceux qu'il faut libérer. */
  coins: readonly CoinTenu[]
  /** Ce que la carte nomme. `metro` : une bouche de métro. */
  lieux: readonly { x: number; z: number; nom: string; metro?: true }[]
}

/** Un métro : des voies toutes droites, du sud au nord, et ses stations. */
export interface Metro {
  /** Là où les rames sortent du noir, et là où elles y retournent, en z. */
  de: number
  a: number
  /** Une rame par voie : où est la voie, en x, et dans quel sens elle roule. */
  voies: readonly { x: number; sens: 1 | -1 }[]
  /** Le milieu de chaque station, en z. */
  stations: readonly number[]
  /** La hauteur des rails. */
  bas: number
}

export interface Ville {
  nom: string
  elements: Element[]
  peintures: Peinture[]
  depart: Place
  reprises?: Reprise[]
  /** Le retour au départ le ramène ici s'il est dans cette zone. */
  departs?: (Place & { zone: Zone })[]
  /** Là où l'attendent des mannequins d'encre pour s'entraîner. */
  mannequins?: Mannequin[]
  /** Quand il y entre, la nuit tombe et il pleut. */
  nuit?: Zone
  lampes?: Lampe[]
  rues?: Rues
  metro?: Metro
  /** En dessous de cette hauteur, il est tombé dans le vide. */
  fond: number
  /** La hauteur où la rue commence à se perdre dans la brume. */
  brume: number
}
