import { RAYON_PIEDS } from '../corps'
import type { Jeu } from '../jeu'
import type { Terrain } from '../terrain'
import type { Passants } from './passants'

/** Ce qui peut arriver dans la rue. Un seul à la fois : `Hasards` choisit lequel, et quand. */
export interface Incident {
  /** Ce que la carte en dit. */
  readonly nom: string
  /** Celui à qui ça arrive, ou là où ça se passe. */
  readonly victime: { readonly x: number; readonly z: number } | null
  /** Là où on a besoin de lui : l'image y met un signe rouge. Null : il y est déjà. */
  readonly repere: Readonly<Point> | null
  /** Les autres passants s'enfuient. */
  readonly danger: boolean
  /** Il commence, si tout s'y prête. */
  commencer(jeu: Jeu, passants: Passants): boolean
  /** Faux quand il est fini. */
  avancer(jeu: Jeu, passants: Passants, dt: number): boolean
  /** Tout est oublié : le perso recommence. */
  oublier(): void
}

export interface Point {
  x: number
  y: number
  z: number
}

/** Le temps qu'un passant remercie avant de repartir, en secondes. */
export const MERCI = 3.2

export const ecart = (un: { x: number; z: number }, autre: { x: number; z: number }): number => Math.hypot(un.x - autre.x, un.z - autre.z)

/** La hauteur du sol sous lui : ce qu'il lâche y tombe, même s'il est en l'air. */
export const auSol = (terrain: Terrain, { x, y, z }: Point): number => terrain.sol(x, z, RAYON_PIEDS, y + 0.5)?.hauteur ?? y
