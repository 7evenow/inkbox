import type { ObjetLibre } from '../../ville/elements'
import { MODELES } from '../rue/modeles'

/** Une boîte droite dans le repère d'un objet : son milieu, et ses demi-mesures. */
export interface Boitier {
  readonly milieu: readonly [number, number, number]
  readonly demi: readonly [number, number, number]
}

/** Sous la voiture, il y a de l'air. En mètres. */
const GARDE_AU_SOL = 0.04

/** Ce qui contient tout l'objet. */
export function boitier({ forme }: ObjetLibre): Boitier {
  const autour = (l: number, h: number, p: number): Boitier => ({ milieu: [0, 0, 0], demi: [l / 2, h / 2, p / 2] })
  switch (forme.genre) {
    case 'boite':
      return autour(...forme.taille)
    case 'cylindre':
      return autour(2 * forme.rayon, forme.hauteur, 2 * forme.rayon)
    case 'boule':
      return autour(2 * forme.rayon, 2 * forme.rayon, 2 * forme.rayon)
    case 'eclat': {
      const [u, v] = [0, 1].map((axe) => forme.contour.reduce((plus, point) => Math.max(plus, Math.abs(point[axe]!)), 0)) as [number, number]
      return autour(2 * u, 2 * v, forme.epais)
    }
    case 'voiture': {
      const { long, large, toit } = MODELES[forme.modele]
      return { milieu: [0, toit / 2, 0], demi: [large / 2, toit / 2, long / 2] }
    }
  }
}

/** Une voiture, c'est une caisse, et une cabine plus courte posée dessus. */
export function boitiersDeVoiture(modele: 'citadine'): readonly [caisse: Boitier, cabine: Boitier] {
  const { long, large, capot, toit, cabine, recul } = MODELES[modele]
  return [
    { milieu: [0, (capot + GARDE_AU_SOL) / 2, 0], demi: [large / 2, (capot - GARDE_AU_SOL) / 2, long / 2] },
    { milieu: [0, (capot + toit) / 2, -recul], demi: [large / 2 - 0.12, (toit - capot) / 2, cabine / 2] },
  ]
}
