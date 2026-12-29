import type { GenreDeDanger } from './boss/dangers'
import type { SorteDeChoc } from './mouvements/encaisser'

/** `super` : il s'est ramassé à l'arrêt, et saute bien plus haut. */
export type GenreDeSaut = 'simple' | 'super'
export type GenreDePrise = 'mur' | 'rebord' | 'barre' | 'poteau' | 'gouttiere'

/** N'importe quel événement : un de la base, ou un que seul un perso connaît. */
export interface Signal {
  readonly nom: string
}

/**
 * Ce qui vient de se passer, quel que soit le perso. Les effets et le son y réagissent, sans rien changer au jeu.
 * Ce qui n'arrive qu'à un seul perso est dans son dossier : pour le premier, `persos/premier/simulation/evenements.ts`.
 */
export type Evenement =
  /** `bonds` : combien de sauts il vient d'enchaîner sans attendre. */
  | { nom: 'saut'; genre: GenreDeSaut; bonds: number }
  /** `amortie` : il va rouler, le choc se sent moins. `aSaFacon` : ce perso retombe à sa façon, voir `Pouvoirs.retombeASaFacon`. */
  | { nom: 'reception'; choc: number; amortie: boolean; aSaFacon: boolean }
  | { nom: 'glissade' }
  | { nom: 'roulade' }
  | { nom: 'obstacle'; genre: 'franchi' | 'plongeon' | 'monte' }
  | { nom: 'prise'; genre: GenreDePrise }
  /** Il saute encore, en l'air. `tour` : de combien il change de direction, en radians, positif vers sa gauche. */
  | { nom: 'second saut'; tour: number }
  /** Il repousse un mur des pieds. */
  | { nom: 'rebond' }
  /** Une barre ou un poteau le lance. */
  | { nom: 'lancer' }
  /** Il réapparaît quelque part, à l'arrêt : tout ce qui flottait autour de lui s'efface. */
  | { nom: 'retour' }
  /** Un adversaire se prépare à frapper, puis son coup part, dans cette direction. */
  | { nom: 'menace'; /** Il ne se pare pas. */ imparable: boolean }
  | { nom: 'attaque'; touche: boolean; dx: number; dz: number }
  /** Un coup le fait reculer ou le met en l'air, puis il tape le sol, et se relève. `dx`, `dz` : là où il est poussé. */
  | { nom: 'choc'; moment: 'coup' | 'sol' | 'releve'; sorte: SorteDeChoc; x: number; y: number; z: number; dx: number; dz: number }
  /** Le coup de trop : il est à terre. */
  | { nom: 'à terre' }
  /** Un mannequin s'écrase au sol à cette vitesse, ou contre un mur. Il est tourné vers `cap`. */
  | { nom: 'mannequin écrasé'; x: number; y: number; z: number; cap: number; mur: boolean; choc: number; sonne?: boolean }
  /** Il est emporté : par un grand geste, ou par celui qu'on a lancé sur lui. */
  | { nom: 'mannequin heurté'; x: number; y: number; z: number; dx: number; dz: number; /** Un coup net l'a traversé : il ne s'ouvrira qu'après. */ net?: boolean; /** Il était sur son chemin : c'est son corps qui l'a percuté. */ percute?: true }
  /** Traversé d'un coup net, il s'ouvre enfin. */
  | { nom: 'mannequin ouvert'; x: number; y: number; z: number }
  /** Le coup qui l'achève, là où il touche. Tout s'arrête pendant `arret`, en secondes. `dernier` : plus personne ne tient debout. */
  | { nom: 'coup de grâce'; x: number; y: number; z: number; arret: number; dernier: boolean }
  /** Une voiture qu'il bloque s'impatiente. */
  | { nom: 'klaxon'; x: number; z: number }
  /** Un passant se fait agresser ici, puis il est tiré d'affaire. */
  | { nom: 'agression'; x: number; z: number }
  | { nom: 'secouru'; x: number; z: number }
  /** Une vitrine vole en éclats, et son alarme sonne. */
  | { nom: 'vitrine' | 'alarme'; x: number; z: number }
  /** Des objets se renversent là, plus ou moins fort : de 0 à 1. */
  | { nom: 'fracas'; x: number; z: number; force: number }
  /** Des pneus crissent : une voiture s'enfuit, dérape, ou pile. */
  | { nom: 'crissement'; x: number; z: number }
  /** Un coin de rue n'est plus à la bande. Combien le sont, sur combien. */
  | { nom: 'libéré'; x: number; z: number; combien: number; total: number }
  /** Un boss : le combat commence, il annonce une grosse attaque de là, il perd de la vie, sa phase finit, ou le combat s'arrête. */
  | { nom: 'boss commence' }
  | { nom: 'boss annonce'; genre: GenreDeDanger; x: number; y: number; z: number }
  | { nom: 'boss ouvert'; x: number; y: number; z: number }
  | { nom: 'boss touché'; x: number; y: number; z: number; combien: number; ouvert: boolean }
  | { nom: 'boss phase'; phase: number; derniere: boolean; x: number; y: number; z: number }
  | { nom: 'boss parti' }
  | { nom: 'boss voiture'; quoi: 'soulevée' | 'renvoyée' | 'écrasée' | 'encaissée'; x: number; y: number; z: number }
  | { nom: 'boss encre'; quoi: 'agrippe' | 'frappe' | 'arraché'; x: number; y: number; z: number }
  | { nom: 'boss foudre'; x: number; y: number; z: number }
  | { nom: 'boss clone'; quoi: 'paraît' | 'crevé'; x: number; y: number; z: number }
  | { nom: 'boss final'; quoi: 'commence' | 'réussi' | 'raté' }
  /** On arrache le sac d'un passant ; un chat perdu miaule ; il vient d'attraper l'un ou l'autre. */
  | { nom: 'vol' | 'miaou' | 'attrapé'; x: number; z: number }

/** Leurs noms. Le type refuse d'en oublier un. */
const DE_LA_BASE: Readonly<Record<Evenement['nom'], true>> = {
  saut: true,
  reception: true,
  glissade: true,
  roulade: true,
  obstacle: true,
  prise: true,
  'second saut': true,
  rebond: true,
  lancer: true,
  retour: true,
  menace: true,
  attaque: true,
  choc: true,
  'à terre': true,
  'mannequin écrasé': true,
  'mannequin heurté': true,
  'mannequin ouvert': true,
  'coup de grâce': true,
  klaxon: true,
  agression: true,
  secouru: true,
  vitrine: true,
  alarme: true,
  crissement: true,
  fracas: true,
  libéré: true,
  vol: true,
  miaou: true,
  attrapé: true,
  'boss commence': true,
  'boss annonce': true,
  'boss touché': true,
  'boss ouvert': true,
  'boss phase': true,
  'boss parti': true,
  'boss voiture': true,
  'boss encre': true,
  'boss foudre': true,
  'boss clone': true,
  'boss final': true,
}

/** Vrai si la base le connaît. Les autres sont à un perso : elle les laisse passer. */
export const deLaBase = (signal: Signal): signal is Evenement => Object.hasOwn(DE_LA_BASE, signal.nom)
