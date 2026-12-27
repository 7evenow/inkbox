import { RECEVOIR } from '../affichage/fardeau'
import type { EtatDePassant } from '../simulation/rue/passants'

/** Ce qu'il fait quand il attend et que rien ne lui arrive. Chacun a sa manie. */
export type Manie = 'Attend' | 'Poches' | 'Telephone' | 'Froid'

/** Comment il marche, selon sa manie. */
export const DEMARCHES: Readonly<Record<Manie, string>> = { Attend: 'Marche', Poches: 'Marche poches', Telephone: 'Marche telephone', Froid: 'Marche' }

/** Ce que font tous les PNJ quand il leur arrive quelque chose. Pour une réaction de plus : son geste dans `sources-perso/pnj/animations_pnj.py`, et une ligne ici. */
export const REACTIONS: Readonly<Partial<Record<EtatDePassant, string>>> = { tremble: 'Peur', appelle: 'Appelle', remercie: 'Remercie', regarde: 'Surpris' }

/** Quand il s'enfuit. */
export const FUITE = 'Fuite'

/** Tous ceux dont il peut avoir besoin. */
export const gestesDe = (manie: Manie): string[] => [...new Set([manie, DEMARCHES[manie], 'Marche', FUITE, ...Object.values(REACTIONS), ...Object.values(RECEVOIR)])]
