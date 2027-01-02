import type { Reglages } from '../reglages'

/**
 * Ce qui se calcule se déclenche selon ses réglages, pas à des vitesses écrites d'avance : qu'on règle sa course ou son saut, et tout suit.
 */

/** À quelle vitesse un saut ordinaire retombe sur un sol plat, en m/s. */
export const chocDUnSaut = ({ impulsion, montee, chute }: Reglages['saut']): number => Math.max(1, impulsion * Math.sqrt(chute / montee))

/** Deux parts de quelque chose, en m/s. */
export const parts = ([de, a]: readonly [number, number], tout: number): readonly [number, number] => [de * tout, a * tout]

/** De sa vitesse de croisière (0) à sa vitesse lancée (1). Jamais deux fois la même : un palier a besoin d'un peu de place. */
export function allures({ croisiere, lancee }: Reglages['course']): (part: number) => number {
  const ecart = Math.max(0.5, lancee - croisiere)
  return (part) => croisiere + ecart * part
}
