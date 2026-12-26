import type { Arme } from '../../ville/elements'

/** Ce que son arme ajoute à la longueur de son bras, en mètres. */
export const PORTEE: Readonly<Record<Arme, number>> = { poings: 0, 'poing américain': 0, couteau: 0.1, tuyau: 0.3, batte: 0.35 }
/** Ce que son coup prend au perso, sur 100. Un mannequin d'encre ne fait presque rien. */
export const DEGATS: Readonly<Record<Arme, number>> = { couteau: 17, 'poing américain': 16, poings: 22, tuyau: 21, batte: 25 }
export const DEGATS_D_ENCRE = 6
/** Et avec quelle force il le repousse. */
export const REPOUSSE: Readonly<Record<Arme, number>> = { couteau: 0.8, 'poing américain': 1, poings: 1.5, tuyau: 1.2, batte: 1.4 }
/** Une lame part vite, une masse s'arme longtemps : combien de fois le temps habituel pour réagir. */
export const PREPARE: Readonly<Record<Arme, number>> = { couteau: 0.82, 'poing américain': 0.92, poings: 1.15, tuyau: 1, batte: 1.08 }
