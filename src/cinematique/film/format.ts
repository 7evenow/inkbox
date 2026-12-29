/**
 * Un film : tout ce qui fait une cinématique, écrit en données. Le jeu le joue (`cinematique.ts`), l'éditeur (`outils/editeur/`)
 * l'ouvre et le change. Les temps sont en secondes depuis le début, les places en mètres, les caps en radians.
 */

export type Qui = 'lui' | 'elle'
export const QUI: readonly Qui[] = ['lui', 'elle']
export type Point = [x: number, y: number, z: number]
export type Sol = [x: number, z: number]

export interface Replique {
  a: number
  duree: number
  qui: Qui
  texte: string
}

/** Un geste de la parole, pris par-dessus la marche ou l'assise. `buste` : le torse suit. `main` : la seule qu'il prend. */
export interface GesteDuFilm {
  a: number
  duree: number
  qui: Qui
  nom: string
  buste?: boolean
  main?: 'G' | 'D'
}

export type Posture = 'attend' | 'debout' | 'marche' | 'assis'

/**
 * Ce que quelqu'un fait à partir de `de`, jusqu'à la place suivante.
 * Debout, en attente ou assis : `ou` et `cap`, ou rien pour rester là où la place d'avant l'a laissé.
 * En marche : il suit `par`, depuis `depart`, ou depuis là où il est. Son pas suit le chemin : ses pieds ne glissent pas.
 */
export interface Place {
  de: number
  posture: Posture
  /** L'animation, quand ce n'est pas celle de sa posture. */
  anim?: string
  ou?: Point
  cap?: number
  /** Le chemin d'une marche : où elle part (absent : d'où il est), les points qu'elle suit, et la hauteur du sol. */
  depart?: Sol
  par?: Sol[]
  y?: number
  /** Le temps qu'il met à prendre son allure et à s'arrêter, en secondes. 0 : il marche déjà. */
  mise?: number
  /** Son pas commence décalé de tant de mètres, pour que les deux ne marchent pas au même pas. */
  phase?: number
}

export interface ActeurDuFilm {
  /** L'animation de sa marche. */
  marche: string
  /** Le décalage de sa respiration, quand il est immobile, en part de cycle. */
  decalage: number
  places: Place[]
}

/** De quoi part une place de caméra : le décor, les pieds de l'un, ou le milieu des deux. */
export type Ancre = 'monde' | 'lui' | 'elle' | 'deux'
/** `droite` : à vitesse égale. `douce` : elle démarre et s'arrête en douceur. */
export type Courbe = 'droite' | 'douce'

export interface Cle {
  /** Où elle tombe dans le plan, de 0 à 1. */
  u: number
  en: Ancre
  p: Point
  /** Comment on y arrive depuis la clé d'avant : la même pour les trois axes, ou une par axe. */
  courbe?: Courbe | [Courbe, Courbe, Courbe]
}

/** Un plan : jusqu'au suivant, l'œil et ce qu'il vise suivent leurs clés. */
export interface Plan {
  de: number
  /** Le champ, en degrés, de haut en bas. */
  champ: number
  oeil: Cle[]
  vise: Cle[]
}

/** Où quelqu'un regarde pendant ce temps. Ailleurs, il regarde l'autre quand on parle. */
export interface RegardDuFilm {
  de: number
  a: number
  qui: Qui
  vers: 'autre' | 'devant' | 'camera' | Point
  /** À quel point sa tête y va, de 0 à 1. */
  force: number
}

/**
 * Une pose retouchée, par-dessus l'animation : de combien chaque os tourne, en degrés, dans le repère du corps.
 * [vers l'avant ou l'arrière, sur lui-même, sur le côté].
 */
/** Une pose de plus dans une retouche, `apres` secondes après son début. On passe de l'une à l'autre en douceur. */
export interface PoseEnPlus {
  apres: number
  os: Record<string, Point>
}

export interface Retouche {
  de: number
  a: number
  /** Le temps qu'elle met à venir et à partir, en secondes. */
  fondu: number
  qui: Qui
  os: Record<string, Point>
  /** Les poses suivantes. `os` est la première, à son début. */
  poses?: PoseEnPlus[]
  /** Sur quelle ligne de l'éditeur elle se range. Sans effet sur la scène. */
  ligne?: number
  /** Posée à la main avant que le regard suive franchement : sous elle, le regard reste celui d'alors. */
  surAncienRegard?: boolean
}

export interface Lampe {
  de: number
  a: number
  en: Point
  portee: number
  couleur: Point
  force: number
}

export interface Fondu {
  de: number
  a: number
  noirDe: number
  noirA: number
}

/** Le temps de passage d'un geste au suivant, changé dans l'éditeur : celui qui commence à `t`, pour les scènes écrites en partition. */
export interface Lissage {
  qui: Qui
  t: number
  fondu: number
}

/**
 * Une animation coupée à `t` et raccordée à une autre, dans les scènes écrites en partition : elle y entre à `de` (de 0 à
 * 1), à la vitesse que donne `duree`, et garde cette image-là si elle est `tenue` (une pose toute prête).
 */
export interface Raccord {
  qui: Qui
  t: number
  anim: string
  de: number
  duree: number
  fondu: number
  tenue?: boolean
}

/** De quoi part un point d'une prise : le décor, l'un des deux, leur milieu, ou ce qu'une scène du toit fait voler. */
export type AncreDePrise = 'monde' | 'lui' | 'elle' | 'deux' | 'v1' | 'v2' | 'v3' | 'encre'
/** Un point à partir d'une ancre : vers l'est, en hauteur, vers le sud, en mètres. */
export type PointDePrise = readonly [AncreDePrise, a: number, h: number, b: number]
/** Comment la caméra arrive à une prise. Sans rien : elle glisse souplement de l'une à l'autre. */
export type Allure = 'douce' | 'droite' | 'fouettee'

/** Une caméra posée à un instant d'une scène du toit : d'où l'on regarde, et quoi. Jouée par `prises.ts`. */
export interface Prise {
  t: number
  oeil: PointDePrise
  vise: PointDePrise
  /** La visée tirée vers quelqu'un d'autre, de cette part : pour garder les deux à l'image. */
  aussi?: readonly [AncreDePrise, part: number]
  champ: number
  /** L'horizon qui penche, en radians. */
  roulis?: number
  /** Un nouveau plan commence ici : on coupe au lieu de glisser. */
  coupe?: boolean
  allure?: Allure
}

export interface Film {
  titre: string
  duree: number
  /** Les moments où l'on change de décor : rien ne se fond d'un côté à l'autre. */
  decors: number[]
  acteurs: Record<Qui, ActeurDuFilm>
  repliques: Replique[]
  gestes: GesteDuFilm[]
  regards: RegardDuFilm[]
  retouches: Retouche[]
  lissages?: Lissage[]
  raccords?: Raccord[]
  /** Combien de lignes de poses retouchées l'éditeur montre pour chacun, s'il y en a plus d'une. */
  lignes?: Partial<Record<Qui, number>>
  camera: Plan[]
  /** Les caméras d'une scène du toit (`retouches.json`). Absentes : celles écrites dans la scène. */
  prises?: Prise[]
  lampes: Lampe[]
  fondus: Fondu[]
}
