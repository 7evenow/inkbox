import type { Effet } from '../../../../simulation/adversaires/effets'
import { type Coup, coup, recule } from './coups'
import type { Forme } from './formes'

/** Ils tombent sur le dos, sonnés, puis se relèvent : un coup élancé ouvre un combat, il ne le finit pas. */
const renverse = (pousse: number, monte: number): Effet => ({ genre: 'projette', plie: true, pousse, monte, vol: 'culbute', releve: true })
/** Sans défense, ou écrasé de très haut, il ne se relève pas. */
const FINI: Effet = { genre: 'projette', plie: true, pousse: 9, monte: 6.5, vol: 'culbute' }

/**
 * Les coups qui partent d'un mouvement de parkour. Les moments où ils touchent sont ceux de animations_elans.py.
 * Aucune garde ne les arrête. En chute, il plonge et frappe le sol : tout ce qui est autour vole. Ses armes ont la leur.
 */
const CHUTE = { plonge: true, perce: true, zone: { rayon: 3, angle: Math.PI, cote: 0 } } as const
export const CHUTES: Readonly<Record<Forme, Coup>> = {
  normale: { ...coup('Chute poing', 0.9, 0.42, 0.7, [0.9, 0], 0.13, renverse(5.5, 5.5)), ...CHUTE },
  lame: { ...coup('Chute lame', 0.94, 0.42, 0.72, [1.1, 0], 0.13, renverse(4.5, 6.5)), ...CHUTE },
  tentacules: { ...coup('Chute massue', 0.96, 0.42, 0.72, [1.5, 0], 0.14, renverse(6.5, 5)), ...CHUTE },
}
/** Depuis un mur, il se détend et arrive le pied en avant, de haut en bas. L'autre reste debout, loin : à lui de continuer. */
export const DU_MUR: Coup = { ...coup('Mur pied', 0.8, 0.42, 0.7, [0.92, 0], 0.12, recule(5.5, 'fort')), vite: 27, perce: true }
/** En glissade, sa jambe fait le tour au ras du sol : ils décollent tous, à portée de ses poings. */
export const EN_GLISSANT: Coup = {
  ...coup('Glisse fauche', 0.72, 0.4, 0.64, [0.85, 0], 0.1, { genre: 'suspend', plie: true, pousse: 1.6, monte: 1.5, tourne: true }),
  ...{ vite: 20, perce: true, zone: { rayon: 2.4, angle: 1.9, cote: 0.3 } },
}
/** En course d'encre, il reprend corps en plein dans le groupe, et ses bras s'ouvrent : ils volent de chaque côté. */
export const EN_ENCRE: Coup = {
  ...coup('Encre belier', 0.82, 0.38, 0.68, [0.75, 0], 0.13, renverse(11, 4.6)),
  ...{ vite: 30, perce: true, zone: { rayon: 2.9, angle: 1.7, cote: 0.7 } },
}
export const TOUS_ELANCES: readonly Coup[] = [...Object.values(CHUTES), DU_MUR, EN_GLISSANT, EN_ENCRE]

/** Le même, pour en finir. */
export const pourDeBon = (choisi: Coup): Coup => ({ ...choisi, effet: FINI })
