import { carrefour, CROISEMENT, DEMI } from '../src/ville/carrefour'
import type { Ville } from '../src/ville/elements'
import { boite } from '../src/ville/formes'

/** D'un carrefour au suivant : ils se touchent presque, comme les pâtés de maisons d'une vraie ville. En mètres. */
export const ESPACE = 2 * DEMI + 16

/**
 * Une ville immense pour les essais : le carrefour, avec tous ses détails et toutes ses lampes, répété `cote` fois dans chaque sens.
 * Elle ne se joue pas : elle sert à vérifier qu'une grande ville ne coûte pas plus cher qu'une petite.
 */
export function grandeVille(cote: number): Ville {
  const { elements, peintures, lampes } = carrefour()
  const places = Array.from({ length: cote * cote }, (_, n) => ({ x: ((n % cote) - (cote - 1) / 2) * ESPACE, z: (Math.floor(n / cote) - (cote - 1) / 2) * ESPACE }))
  const partout = <T extends { x: number; z: number }>(choses: readonly T[]): T[] =>
    places.flatMap(({ x, z }) => choses.map((chose) => ({ ...chose, x: chose.x - CROISEMENT.x + x, z: chose.z - CROISEMENT.z + z })))
  // Le pont et les immeubles d'à côté dépassent sur le voisin : on ne garde que le carrefour lui-même.
  const dedans = ({ x, z }: { x: number; z: number }) => Math.max(Math.abs(x - CROISEMENT.x), Math.abs(z - CROISEMENT.z)) < DEMI + 7
  const large = cote * ESPACE
  return {
    nom: 'Une grande ville',
    elements: [boite([0, -1.2, 0], [large, 1, large], 'asphalte'), ...partout(elements.filter(dedans))],
    peintures: partout(peintures.filter(dedans)),
    lampes: partout(lampes),
    depart: { x: 0, y: 0, z: 0, cap: 0 },
    nuit: { x: [-Infinity, Infinity], z: [-Infinity, Infinity] },
    fond: -9,
    brume: -9,
  }
}
