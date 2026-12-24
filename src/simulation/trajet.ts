import { approcher } from '../commun/maths'
import type { Corps } from './corps'

/** Vitesse de montée à ne pas dépasser, en m/s. Trop près d'un obstacle, il avance un peu moins vite. */
const MONTEE_MAX = 9
/** En encre, il n'a presque plus de poids. */
export const MONTEE_EN_ENCRE = 20
/** Avec quelle force il retrouve sa vitesse une fois monté, en m/s². */
const REPRISE = 45
const QUART_DE_TOUR = Math.PI / 2

/** Un chemin tracé d'avance au-dessus d'un obstacle : tout droit, d'abord en montant, puis à plat. */
export interface Trajet {
  /** Son départ, et sa direction. */
  readonly x: number
  readonly y: number
  readonly z: number
  readonly dx: number
  readonly dz: number
  /** La longueur du chemin, et de sa montée. */
  readonly longueur: number
  readonly montee: number
  /** Hauteur de ses pieds une fois monté. */
  readonly sommet: number
  /** L'obstacle : la distance où il commence, celle où il finit, et la hauteur de son dessus. */
  readonly face: number
  readonly fond: number
  readonly dessus: number
  /** La vitesse qu'il cherche à garder. */
  readonly allure: number
  /** Ce qu'il a déjà parcouru. */
  fait: number
}

export const sansTrajet = (): Trajet => ({
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dz: 1,
  longueur: 0,
  montee: 0,
  sommet: 0,
  face: 0,
  fond: 0,
  dessus: 0,
  allure: 0,
  fait: 0,
})

/** Avance sur le chemin. Renvoie vrai au bout. */
export function suivreLeTrajet(corps: Corps, trajet: Trajet, dt: number, monteeMax = MONTEE_MAX): boolean {
  const { x, y, z, dx, dz, longueur, montee, sommet, allure } = trajet
  const hauteur = sommet - y
  const vitesseMax = trajet.fait < montee && hauteur > 0 ? (monteeMax * montee) / (hauteur * QUART_DE_TOUR) : Infinity
  const vitesse = Math.min(approcher(corps.vitesse, allure, REPRISE * dt), vitesseMax)
  trajet.fait = Math.min(longueur, trajet.fait + vitesse * dt)
  const part = Math.min(1, trajet.fait / montee)
  corps.porter(x + dx * trajet.fait, y + hauteur * Math.sin(part * QUART_DE_TOUR), z + dz * trajet.fait, dt)
  corps.filer(Math.atan2(dx, dz), vitesse)
  return trajet.fait >= longueur
}
