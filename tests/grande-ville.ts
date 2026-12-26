import { grandQuartier } from '../src/ville/grand-quartier'
import { enX, enZ } from '../src/ville/grand-quartier/plan'
import type { Ville } from '../src/ville/elements'
import { boite } from '../src/ville/formes'

/** Un pâté de maisons du premier quartier, entre la rue des restaurants et la place, et sa moitié de côté. En mètres. */
const [CENTRE, DEMI] = [{ x: enX(-105), z: enZ(0) }, 45]
/** D'un pâté au suivant : ils se touchent presque, comme ceux d'une vraie ville. */
export const ESPACE = 2 * DEMI + 2

/**
 * Une ville immense pour les essais : un pâté de maisons, avec tous ses détails et toutes ses lampes, répété `cote` fois dans chaque sens.
 * Elle ne se joue pas : elle sert à vérifier qu'une grande ville ne coûte pas plus cher qu'une petite.
 */
export function grandeVille(cote: number): Ville {
  const { elements, peintures, lampes } = grandQuartier()
  const places = Array.from({ length: cote * cote }, (_, n) => ({ x: ((n % cote) - (cote - 1) / 2) * ESPACE, z: (Math.floor(n / cote) - (cote - 1) / 2) * ESPACE }))
  const dedans = ({ x, y, z }: { x: number; y: number; z: number }) => y > -0.5 && Math.max(Math.abs(x - CENTRE.x), Math.abs(z - CENTRE.z)) < DEMI
  const partout = <T extends { x: number; y: number; z: number }>(choses: readonly T[]): T[] => {
    const gardees = choses.filter(dedans)
    return places.flatMap(({ x, z }) => gardees.map((chose) => ({ ...chose, x: chose.x - CENTRE.x + x, z: chose.z - CENTRE.z + z })))
  }
  const large = cote * ESPACE
  return {
    nom: 'Une grande ville',
    elements: [boite([0, -1.2, 0], [large, 1, large], 'asphalte'), ...partout(elements)],
    peintures: partout(peintures),
    lampes: partout(lampes),
    depart: { x: 0, y: 0, z: 0, cap: 0 },
    nuit: { x: [-Infinity, Infinity], z: [-Infinity, Infinity] },
    fond: -9,
    brume: -9,
  }
}
