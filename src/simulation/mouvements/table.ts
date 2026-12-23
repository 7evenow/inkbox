import { accroupi } from './accroupi'
import { chute } from './chute'
import type { Mouvement } from './contrat'
import { course } from './course'
import { demiTour } from './demi-tour'
import { glissade } from './glissade'
import { roulade } from './roulade'
import { saut } from './saut'
import { sautLong } from './saut-long'

/**
 * La table des priorités, du plus fort au plus faible.
 * À chaque pas, le premier qui peut commencer prend la main sur ceux d'en dessous.
 */
export const MOUVEMENTS: readonly Mouvement[] = [sautLong, saut, chute, roulade, glissade, accroupi, demiTour, course]
