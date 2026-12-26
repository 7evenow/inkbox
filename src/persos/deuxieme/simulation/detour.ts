import { degage } from '../../../simulation/abords'
import { RAYON, RAYON_PIEDS } from '../../../simulation/corps'
import type { Jeu } from './jeu'

/** Un store ou une corniche ne l'arrête pas s'il avance de moins que ça au-dessus d'elle, et si on en voit le dessus d'aussi près. En mètres. */
const [AVANCEE, PAS, EPAIS] = [3.6, 0.2, 5]
/** Elle passe à cette distance du dessus, et revient vers le mur un peu plus haut. */
const [AU_RAS, REVIENT] = [0.1, 0.9]
/** À cette vitesse, en m/s. */
const VITE = 22

/** Sa route autour de ce qui dépasse du mur : quatre points d'une courbe, et où elle en est, de 0 à 1. */
export interface Detour {
  points: readonly (readonly [number, number, number])[]
  part: number
  duree: number
}

/** De quoi contourner ce qui l'arrête au-dessus d'elle. Null : c'est trop grand. */
export function contourner({ corps, terrain, appui: { nx, nz } }: Jeu): Detour | null {
  const { x, y, z, hauteur } = corps
  const dessus = terrain.sol(x, z, RAYON_PIEDS, y + hauteur + EPAIS)?.hauteur ?? -Infinity
  if (dessus < y + hauteur - 0.1) return null
  for (let loin = PAS; loin <= AVANCEE; loin += PAS) {
    const [la, ici] = [x + nx * loin, z + nz * loin]
    if (!degage(terrain, la, ici, y, dessus + REVIENT + hauteur - y) || terrain.plafond(la, ici, RAYON, y + hauteur) < dessus + REVIENT + hauteur) continue
    if (!degage(terrain, x + nx * 0.05, z + nz * 0.05, dessus + AU_RAS, hauteur)) return null
    // La courbe coupe ses angles : elle vise un peu plus loin pour passer au large.
    const large = loin * 1.3
    const points = [[x, y, z], [x + nx * large, y - 0.2, z + nz * large], [x + nx * large, dessus + REVIENT, z + nz * large], [x, dessus + REVIENT, z]] as const
    return { points, part: 0, duree: (loin * 1.6 + dessus + REVIENT - y) / VITE }
  }
  return null
}

/** Un pas de plus sur sa route. Vrai : elle est passée. */
export function suivreLeDetour({ corps }: Jeu, detour: Detour, dt: number): boolean {
  detour.part = Math.min(1, detour.part + dt / detour.duree)
  const t = detour.part
  const poids = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t ** 3]
  const [x, y, z] = [0, 1, 2].map((axe) => detour.points.reduce((somme, point, i) => somme + point[axe]! * poids[i]!, 0)) as [number, number, number]
  corps.porter(x, y, z, dt)
  return t >= 1
}
