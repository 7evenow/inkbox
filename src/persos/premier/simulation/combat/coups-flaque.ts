import type { Effet } from '../../../../simulation/adversaires/effets'
import { type Coup, coup, recule } from './coups'
import type { Forme } from './formes'

/** Les deux premiers ne touchent personne eux-mêmes : c'est l'encre au sol qui fait le reste. Voir `flaque.ts`. Les moments sont ceux de animations_flaque.py. */
const RIEN: Effet = { genre: 'encaisse', reaction: 'secousse', miroir: false, pousse: 0 }

/** Il plaque ses mains au sol, et l'encre s'étale autour de lui. */
export const REPAND: Coup = { ...coup('Flaque', 0.6, 0.34, 0.62, [0, 0], 0, RIEN), flaque: 'répand' }
/** Son arme plonge dans la flaque, et en ressort sous celui qu'il vise. */
export const JAILLIT: Readonly<Record<Exclude<Forme, 'normale'>, Coup>> = {
  lame: { ...coup('Flaque lame', 0.66, 0.34, 0.66, [0, 0], 0, RIEN), flaque: 'jaillit' },
  tentacules: { ...coup('Flaque tentacules', 0.66, 0.32, 0.66, [0, 0], 0, RIEN), flaque: 'jaillit' },
}
/** Il se laisse avaler par l'encre, file dessous, et surgit dans le dos de celui qu'il vise, le poing en avant. Sans personne, il ressort là où il pousse. */
export const SURGIT: Coup = { ...coup('Flaque surgit', 0.74, 0.5, 0.68, [1, 0], 0.09, recule(1.2, 'fort')), flaque: 'plonge' }
/** L'autre était sans défense : il ne s'en relève pas. */
export const SURGIT_FINAL: Coup = { ...SURGIT, arret: 0.14, fort: true, effet: { genre: 'projette', plie: false, pousse: 3, monte: 9, vol: 'culbute' } }
export const TOUS_DE_LA_FLAQUE: readonly Coup[] = [REPAND, ...Object.values(JAILLIT), SURGIT]
