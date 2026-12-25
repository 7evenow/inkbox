import { type Corps, MARCHE, RAYON, RAYON_PIEDS } from './corps'
import type { Mur, Solide, Terrain } from './terrain'

/** Écart entre deux coups de sonde devant lui. */
const SONDE = 0.12
/** Largeur de la sonde : un peu plus étroite que lui, pour ignorer ce qu'il ne fait que frôler. */
const RAYON_SONDE = 0.2
/** Un mur lui fait face jusqu'à cet angle, donné par son cosinus : environ 58°. */
const FACE = 0.53
/** De combien le sol doit descendre pour que l'obstacle soit derrière lui. */
const CREUX = 0.3
/** Juste derrière une arête : on y lit la hauteur du dessus. */
const DERRIERE = 0.06
/** La place qu'il faut à ses mains au-dessus d'un rebord. */
const PLACE_DES_MAINS = 0.4

/** Un obstacle devant lui. */
export interface Obstacle {
  /** Distance jusqu'à sa face, dans la direction où il va. */
  distance: number
  /** Hauteur de son dessus, dans la ville. */
  dessus: number
  /** Direction vers laquelle sa face est tournée. */
  nx: number
  nz: number
}

/** L'arête en haut d'un mur : un point en face de lui, et la direction vers laquelle le mur est tourné. */
export interface Rebord {
  x: number
  y: number
  z: number
  nx: number
  nz: number
  /** Il y a la place de s'y tenir debout. */
  libre: boolean
}

/** Un poteau plus mince ne se grimpe pas, et on ne court pas dessus. */
const GROS_CYLINDRE = 0.6

/** Il s'accroche à tout, sauf au bord du terrain. */
const accrochable = ({ element }: Solide): boolean => element.role !== 'limite'
const estMince = ({ element }: Solide): boolean => element.forme === 'cylindre' && element.rayon < GROS_CYLINDRE

const enFace = (dx: number, dz: number) => (solide: Solide, nx: number, nz: number) => accrochable(solide) && nx * dx + nz * dz < -FACE

/** Un poteau s'attrape. Seul son bout, à cette hauteur au plus au-dessus de ses pieds, se franchit. */
const BOUT = 0.85
const sAttrape = ({ element, haut }: Solide, pieds: number): boolean =>
  element.forme === 'cylindre' && element.prise === 'poteau' && haut > pieds + BOUT

/** Rien ne gêne un corps à cet endroit, de `sol` à `sol + hauteur`. */
export function degage(terrain: Terrain, x: number, z: number, sol: number, hauteur: number): boolean {
  return terrain.mur(x, z, RAYON * 0.8, sol + 0.1, sol + hauteur) === null
}

/** Le premier obstacle dans cette direction, s'il ne dépasse pas `hauteurMax` au-dessus de ses pieds. */
export function chercherObstacle(terrain: Terrain, corps: Corps, dx: number, dz: number, portee: number, hauteurMax: number): Obstacle | null {
  const { x, y, z, hauteur } = corps
  const devant = enFace(dx, dz)
  const garder = (solide: Solide, nx: number, nz: number) => devant(solide, nx, nz) && !sAttrape(solide, y)
  for (let avance = 0; avance <= portee; avance += SONDE) {
    const mur = terrain.mur(x + dx * avance, z + dz * avance, RAYON_SONDE, y + MARCHE, y + hauteur, garder)
    if (!mur) continue
    const { x: nx, z: nz } = mur
    const distance = avance + (RAYON_SONDE - mur.profondeur) / -(nx * dx + nz * dz)
    if (distance > portee) return null
    const [fx, fz] = [x + dx * distance, z + dz * distance]
    const dessus = terrain.sol(fx - nx * DERRIERE, fz - nz * DERRIERE, 0.02, y + hauteurMax)?.hauteur ?? -Infinity
    // Une rampe ou un escalier y mène : il suffit de courir.
    const pied = terrain.sol(fx + nx * DERRIERE, fz + nz * DERRIERE, 0.02, dessus)?.hauteur ?? -Infinity
    return dessus > y + MARCHE && dessus > pied + MARCHE ? { distance, dessus, nx, nz } : null
  }
  return null
}

/**
 * L'épaisseur d'un obstacle, s'il peut passer par-dessus et ressortir derrière. Sinon null.
 * `place` : la hauteur qu'il lui faut au-dessus.
 */
export function mesurerLePassage(
  terrain: Terrain,
  corps: Corps,
  { distance, dessus }: Obstacle,
  dx: number,
  dz: number,
  epaisseurMax: number,
  place: number,
): number | null {
  let epaisseur = 0
  for (;;) {
    epaisseur += SONDE / 2
    const x = corps.x + dx * (distance + epaisseur)
    const z = corps.z + dz * (distance + epaisseur)
    if (epaisseur > epaisseurMax || !degage(terrain, x, z, dessus, place)) return null
    const sol = terrain.sol(x, z, 0.02, dessus + 0.25)
    if (!sol || sol.hauteur < dessus - CREUX) break
  }
  for (let sortie = distance + epaisseur; sortie < distance + epaisseur + RAYON + SONDE; sortie += SONDE) {
    if (!degage(terrain, corps.x + dx * sortie, corps.z + dz * sortie, dessus, place)) return null
  }
  return epaisseur
}

/** Un mur voisin gêne sa montée s'il passe à moins de ça de son milieu, en mètres, à ces parts du chemin. */
const [COIN, EN_CHEMIN] = [0.15, [0.25, 0.5, 0.75]] as const
/** Peut-il se tenir debout sur cet obstacle, à cette distance derrière sa face, et y aller sans mordre sur le coin d'un mur voisin ? */
export function peutMonterDessus(terrain: Terrain, corps: Corps, { distance, dessus }: Obstacle, dx: number, dz: number, derriere: number): boolean {
  const x = corps.x + dx * (distance + derriere)
  const z = corps.z + dz * (distance + derriere)
  const sol = terrain.sol(x, z, RAYON_PIEDS, dessus + 0.25)
  if (!sol || sol.hauteur <= dessus - CREUX || !degage(terrain, x, z, dessus + 0.15, corps.debout - 0.15)) return false
  return EN_CHEMIN.every((part) => {
    const la = distance + derriere * part
    return !terrain.mur(corps.x + dx * la, corps.z + dz * la, COIN, dessus + 0.15, dessus + corps.debout)
  })
}

/**
 * Le rebord à portée de ses mains dans cette direction. `min` et `max` : sa hauteur au-dessus des pieds.
 * Au sol, il faut que le mur lui barre la route : une poutre sous laquelle il passe n'en est pas un.
 */
export function chercherRebord(terrain: Terrain, corps: Corps, dx: number, dz: number, portee: number, min: number, max: number): Rebord | null {
  const { x, y, z, auSol, hauteur } = corps
  const mur = terrain.mur(x, z, RAYON + portee, y + min, y + (auSol ? hauteur : max), enFace(dx, dz))
  if (!mur || estMince(mur.solide)) return null
  const { x: nx, z: nz } = mur
  const ecart = RAYON + portee - mur.profondeur
  // Il est dessous : c'est un plafond, pas un mur.
  if (ecart < 0) return null
  // Un point de l'arête, juste en face de lui.
  const bx = x - nx * ecart
  const bz = z - nz * ecart
  const sol = terrain.sol(bx - nx * DERRIERE, bz - nz * DERRIERE, 0.02, y + max)
  if (!sol || sol.hauteur <= y + min) return null
  const dessus = sol.hauteur
  // Entre deux blocs collés, il n'y a pas de bord : le dessus continue vers lui.
  const pied = terrain.sol(bx + nx * DERRIERE, bz + nz * DERRIERE, 0.02, dessus)
  if (pied && pied.hauteur > dessus - MARCHE) return null
  if (terrain.mur(bx - nx * 0.1, bz - nz * 0.1, 0.08, dessus + 0.05, dessus + PLACE_DES_MAINS)) return null
  // Le bord du terrain passe entre lui et ce rebord : il ne le traverse pas en montant.
  for (let avance = 0; avance < ecart; avance += SONDE) {
    if (terrain.mur(x - nx * avance, z - nz * avance, SONDE, dessus, dessus + PLACE_DES_MAINS, (solide) => !accrochable(solide))) return null
  }
  const recul = RAYON + DERRIERE
  return { x: bx, y: dessus, z: bz, nx, nz, libre: degage(terrain, bx - nx * recul, bz - nz * recul, dessus + 0.15, corps.debout - 0.15) }
}

/** Le mur contre lequel il peut courir ou s'appuyer : assez haut pour ses pieds comme pour ses mains. */
export function chercherMur(terrain: Terrain, { x, y, z }: Corps, portee: number, garder: (nx: number, nz: number) => boolean = () => true): Mur | null {
  const estUnMur = (solide: Solide) => accrochable(solide) && !solide.element.fin && !estMince(solide)
  return terrain.mur(x, z, RAYON + portee, y + 1, y + 0.4, (solide, nx, nz) => estUnMur(solide) && garder(nx, nz))
}

/** De combien il est au-dessus du sol. */
export function hauteurLibre(terrain: Terrain, { x, y, z }: Corps): number {
  const sol = terrain.sol(x, z, RAYON_PIEDS, y + 0.25)
  return sol ? y - sol.hauteur : Infinity
}
