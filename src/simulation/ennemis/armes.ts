import type { Arme } from '../../ville/elements'

/** Ce que son arme ajoute à la longueur de son bras, en mètres. */
export const PORTEE: Readonly<Record<Arme, number>> = { poings: 0, 'poing américain': 0, couteau: 0.1, tuyau: 0.3, batte: 0.35 }
