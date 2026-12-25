import { type Coup, coup, type Effet } from './coups'
import type { Forme } from './formes'

/** Ces gestes ne touchent personne eux-mêmes : c'est l'encre au sol qui fait le reste. Voir `flaque.ts`. Les moments sont ceux de animations_flaque.py. */
const RIEN: Effet = { genre: 'encaisse', reaction: 'secousse', miroir: false, pousse: 0 }

/** Il plaque ses mains au sol, et l'encre s'étale autour de lui. */
export const REPAND: Coup = { ...coup('Flaque', 0.6, 0.34, 0.62, [0, 0], 0, RIEN), flaque: 'répand' }
/** Son arme plonge dans la flaque, et en ressort sous celui qu'il vise. */
export const JAILLIT: Readonly<Record<Exclude<Forme, 'normale'>, Coup>> = {
  lame: { ...coup('Flaque lame', 0.66, 0.34, 0.66, [0, 0], 0, RIEN), flaque: 'jaillit' },
  tentacules: { ...coup('Flaque tentacules', 0.66, 0.32, 0.66, [0, 0], 0, RIEN), flaque: 'jaillit' },
}
export const TOUS_DE_LA_FLAQUE: readonly Coup[] = [REPAND, ...Object.values(JAILLIT)]
