import type { Modele } from '../../simulation/rue/modeles'
import { MODELES } from '../../simulation/rue/modeles'
import { boite } from '../formes'
import type { Element, Matiere, Peinture } from '../elements'

/**
 * Le dernier étage du parking : ses voitures garées et sa cage d'escalier. La scène du toit s'y joue.
 * La ville ne pose ici que de quoi s'y cogner et les places peintes : la cinématique les dessine, pour pouvoir les casser.
 * Les places se comptent depuis le milieu du toit : `a` vers l'est, `b` vers le sud.
 */

/** Le milieu du toit, dans la ville : le dessus du quatrième étage. */
export const TOIT = { x: -150.5, y: 13.6, z: -82 }

/** La cage d'escalier : son milieu, et ce qu'elle mesure. Sa face regarde l'ouest. */
export const CAGE = { a: 11, b: 0, large: 2.4, haut: 2.64, long: 3.6 }

/** Une voiture garée. `cap` : 0, l'avant vers le sud ; 180, vers le nord. En degrés. */
export interface Garee {
  modele: Modele
  peinture: Matiere
  a: number
  b: number
  cap: 0 | 180
}

/** La camionnette dans laquelle il est jeté : la scène la froisse. */
export const CAMIONNETTE: Garee = { modele: 'van', peinture: 'grisAuto', a: -11, b: 0, cap: 0 }

/** La largeur d'une place. */
const PLACE = 2.7
/**
 * Les rangées : leur milieu en `b`, où commence la première place en `a`, et qui y est garé, place après place.
 * Elles restent sur les côtés : le milieu du toit est à eux, pour se battre.
 */
const RANGEES: readonly { b: number; a: number; cap: 0 | 180; garees: readonly (readonly [Modele, Matiere] | null)[] }[] = [
  // Celle de la camionnette, qui en occupe la dernière place.
  { b: 0, a: -19.1, cap: 0, garees: [['berline', 'mur'], ['citadine', 'corail'], null] },
  // Au nord.
  { b: -13.5, a: -18.9, cap: 0, garees: [['kangoo', 'mur'], null, ['berline', 'bordeauxAuto'], ['citadine', 'jaune'], ['r34', 'bleuAuto'], null, ['berline', 'grisAuto'], null, ['kangoo', 'verreAuto'], ['supra', 'orangeAuto'], null, null, ['berline', 'vertAuto']] },
  // Au sud.
  { b: 17, a: -18.9, cap: 180, garees: [['citadine', 'violet'], ['berline', 'metal'], null, ['sportive', 'jaune'], null, null, ['citadine', 'vertAuto'], ['berline', 'bordeauxAuto'], ['supra', 'mur'], null, null, ['kangoo', 'mur']] },
]

export const GAREES: readonly Garee[] = RANGEES.flatMap(({ b, a, cap, garees }) =>
  garees.flatMap((voiture, i) => (voiture ? [{ modele: voiture[0], peinture: voiture[1], a: a + i * PLACE, b, cap }] : [])),
)

/** Sa caisse, et sa cabine par-dessus. */
function solide({ modele, a, b, cap }: Garee): Element[] {
  const { long, large, capot, toit, cabine, recul } = MODELES[modele]
  const [x, z] = [TOIT.x + a, TOIT.z + b]
  const arriere = cap === 0 ? -recul : recul
  return [
    boite([x, TOIT.y, z], [large, capot, long], 'metal', { role: 'invisible' }),
    boite([x, TOIT.y + capot, z + arriere], [large - 0.2, toit - capot, cabine], 'metal', { role: 'invisible' }),
  ]
}

/** De quoi se cogner à la cage. La scène la fait sauter : on l'enlève alors du terrain. */
export const MUR_DE_LA_CAGE: Element = boite([TOIT.x + CAGE.a, TOIT.y, TOIT.z + CAGE.b], [CAGE.large, CAGE.haut + 0.18, CAGE.long], 'beton', { role: 'invisible', masque: true })

/** De quoi se cogner à chacune des voitures garées, dans l'ordre de `GAREES` : un boss peut les arracher à leur place. */
export const SOLIDES_DES_GAREES: readonly (readonly Element[])[] = GAREES.map(solide)

export const SOLIDES_DU_TOIT: Element[] = [
  ...solide(CAMIONNETTE),
  ...SOLIDES_DES_GAREES.flat(),
  MUR_DE_LA_CAGE,
]

/** Les traits blancs entre les places, camionnette comprise. */
export const PLACES_PEINTES: Peinture[] = RANGEES.flatMap(({ b, a, garees }) => {
  const combien = garees.length + (b === CAMIONNETTE.b ? 1 : 0)
  return Array.from({ length: combien + 1 }, (_, i): Peinture => ({ motif: 'trait', x: TOIT.x + a + (i - 0.5) * PLACE, y: TOIT.y + 0.012, z: TOIT.z + b, taille: 0.11, longueur: 4.8, cap: 90, auSol: true, matiere: 'mur' }))
})
