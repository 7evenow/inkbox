import { chercherMur, chercherRebord, hauteurLibre, type Rebord } from '../abords'
import { MARCHE, MARCHE_EN_LAIR } from '../corps'
import type { Jeu } from '../jeu'
import type { Mur } from '../terrain'

/** Sous cette vitesse, un obstacle à mi-hauteur se grimpe au lieu de se franchir. */
const PETITE_ALLURE = 4.6
/** Ce que ses mains atteignent au-dessus de ses pieds : depuis le sol, en l'air, et en grimpant. */
const ALLONGE_DU_SOL = 2.35
const ALLONGE_EN_LAIR = 2.1
const ALLONGE_EN_GRIMPANT = 2.25
/** À quelle distance d'un mur il l'attrape, en plus de sa vitesse. */
const PORTEE = 0.12
const PORTEE_EN_GRIMPANT = 0.35
/** Les mouvements où il grimpe déjà. */
const EN_GRIMPANT = ['grimpe', 'gouttière']
/** À cette distance du sol, il n'est plus en train de marcher : il peut s'appuyer au mur. */
export const DECOLLE = 0.5
/** Deux faces tournées presque du même côté sont peut-être le même mur : c'est le cosinus de l'angle entre elles. */
const MEME_SENS = 0.9

/** La direction vers laquelle un mur est tourné. */
type Orientation = Pick<Mur, 'x' | 'z'>

/** Un mur dont il s'est déjà servi : il ne resservira pas tant qu'il n'a rien touché d'autre. */
export interface Face {
  nx: number
  nz: number
  /** Distance de la face à l'origine, dans sa direction. */
  distance: number
}

/** De combien il pousse vers un mur : 1 droit dedans, 0 le long ou sans direction, -1 à l'opposé. */
export const pousseVers = ({ ordres }: Jeu, nx: number, nz: number): number =>
  ordres.force > 0 ? -(ordres.x * nx + ordres.z * nz) : 0

/** Sa vitesse vers un mur. */
export const vaVers = ({ corps }: Jeu, nx: number, nz: number): number => -(corps.vx * nx + corps.vz * nz)

export const faceDe = ({ corps }: Jeu, { x, z }: Orientation): Face => ({ nx: x, nz: z, distance: corps.x * x + corps.z * z })

export function memeFace(jeu: Jeu, face: Face | null, mur: Orientation): boolean {
  if (!face) return false
  const { nx, nz, distance } = faceDe(jeu, mur)
  return nx * face.nx + nz * face.nz > MEME_SENS && Math.abs(distance - face.distance) < 0.8
}

/** Le rebord sur lequel il veut monter, s'il est à portée de main. `depuis` : le mouvement où il est en l'attrapant. */
export function rebordVoulu(jeu: Jeu, depuis = jeu.mouvement): Rebord | null {
  const { corps, terrain, ordres } = jeu
  // En encre, son élan l'emporte au-dessus du bord.
  if (ordres.force === 0 || (jeu.liquide && corps.vy > 0)) return null
  const { auSol, vitesse } = corps
  let min = MARCHE_EN_LAIR
  if (auSol) {
    // Lancé, un obstacle à mi-hauteur se franchit : inutile de s'y arrêter.
    min = vitesse < PETITE_ALLURE ? MARCHE : jeu.reglages.parkour.franchir
  }
  const grimpe = EN_GRIMPANT.includes(depuis)
  const max = auSol ? ALLONGE_DU_SOL : grimpe ? ALLONGE_EN_GRIMPANT : ALLONGE_EN_LAIR
  const portee = (grimpe ? PORTEE_EN_GRIMPANT : PORTEE) + vitesse * 0.06
  const rebord = chercherRebord(terrain, corps, ordres.x, ordres.z, portee, min, max)
  return rebord?.libre ? rebord : null
}

/** Le mur contre lequel il peut s'appuyer, s'il a quitté le sol. */
export function murAPortee(jeu: Jeu, portee: number, garder?: (nx: number, nz: number) => boolean): Mur | null {
  const { corps, terrain } = jeu
  const mur = chercherMur(terrain, corps, portee, garder)
  return mur && hauteurLibre(terrain, corps) > DECOLLE ? mur : null
}
