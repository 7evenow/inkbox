import type { Effet } from '../../../../simulation/adversaires/effets'
import type { Mannequin } from '../../../../simulation/adversaires/mannequin'
import { type Coup, coup, recule } from './coups'
import type { Forme } from './formes'

/** Son fouet le lance bien plus vite que ses jambes. En m/s. */
const VITE = 34
/** Déjà en l'air, l'autre y reste. Sans défense, il s'envole pour de bon. */
const LA_HAUT: Effet = { genre: 'suspend', plie: true, pousse: 2.4, monte: 0.3, tourne: false }
const FINI: Effet = { genre: 'projette', plie: true, pousse: 14, monte: 3.4, vol: 'culbute' }

/**
 * Un appui sur le fouet : l'encre l'arrache du sol, et il arrive sur l'autre au bout de son élan. Les moments où il touche sont ceux de animations_fouet.py.
 * À mains nues, les deux pieds joints dans la poitrine, ou le poing armé pendant tout le vol. Sa lame dehors, elle traîne derrière lui, puis remonte en travers.
 */
const PIEDS: Coup = { ...coup('Fouet pieds', 0.76, 0.42, 0.66, [0.95, 0], 0.1, recule(4, 'fort')), vite: VITE }
const POING: Coup = { ...coup('Fouet poing', 0.68, 0.42, 0.62, [1.32, 0], 0.1, recule(3, 'visage')), vite: VITE }
const LAME: Coup = { ...coup('Fouet lame', 0.74, 0.42, 0.64, [1.5, 0], 0.1, recule(2.6, 'tour')), vite: VITE, zone: { rayon: 2.8, angle: 1.3, cote: 0.4 } }
const DE_CHAQUE_FORME: Readonly<Record<Forme, readonly Coup[]>> = { normale: [PIEDS, POING], lame: [LAME], tentacules: [PIEDS, POING] }
export const TOUS_AU_FOUET: readonly Coup[] = [PIEDS, POING, LAME]

/** Comment il arrive sur lui : chacun son tour, et selon ce que l'autre peut encore. */
export function auBoutDuFouet(lui: Mannequin, forme: Forme, tour: number): Coup {
  const coups = DE_CHAQUE_FORME[forme]
  const choisi = coups[tour % coups.length]!
  if (lui.enLAir) return { ...choisi, dessus: -0.1, effet: LA_HAUT }
  return lui.sansDefense ? { ...choisi, effet: FINI } : choisi
}
