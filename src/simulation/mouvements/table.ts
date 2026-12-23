import type { Mouvement } from './contrat'
import { chute } from './chute'
import { course } from './course'
import { demiTour } from './demi-tour'
import { saut } from './saut'

/**
 * La table des priorités, du plus fort au plus faible.
 * À chaque pas, le premier qui peut commencer prend la main sur ceux d'en dessous.
 */
export const MOUVEMENTS: readonly Mouvement[] = [saut, chute, demiTour, course]
