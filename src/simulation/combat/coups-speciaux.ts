import { type Coup, coup, type Effet, recule } from './coups'
import type { Forme } from './formes'

/**
 * Les coups spéciaux : il traverse tout le groupe. Les moments où ils touchent sont ceux de animations_speciaux.py. Le reste est dans `traversee.ts`.
 * Chacun reste figé là où il l'a frappé, et tous s'envolent ensemble au dernier.
 */
const bond = (choisi: Coup, comment: NonNullable<Coup['bond']>): Coup => ({ ...choisi, perce: true, bond: comment })

/** Aux poings, il devient encre d'un ennemi à l'autre, et reprend corps en frappant. Jamais deux fois de suite le même coup. */
const FILE = { arme: 0, vite: 46, haut: 0, encre: true } as const
const AUX_POINGS: readonly Coup[] = [
  bond(coup('Trait poing', 0.44, 0.3, 0.5, [1.35, 0], 0.045, recule(0.4, 'visage')), FILE),
  bond(coup('Trait coude', 0.44, 0.3, 0.5, [0.95, 0], 0.045, recule(0.4, 'côté')), FILE),
  bond(coup('Trait pied', 0.46, 0.3, 0.5, [1.05, 0], 0.045, recule(0.4, 'tour')), FILE),
  bond(coup('Trait crochet', 0.44, 0.3, 0.5, [1.05, 0], 0.045, recule(0.4, 'ventre')), FILE),
  bond(coup('Trait final', 0.86, 0.26, 0.6, [1.25, 0], 0.17, recule(0.4, 'ventre')), FILE),
]
/** Avec ses tentacules, il s'accroche à chacun et se lance sur lui, d'un arc à l'autre. Il retombe sur le dernier. */
const SE_LANCE = { arme: 0.03, vite: 24, haut: 0.9, encre: false } as const
const AUX_TENTACULES: readonly Coup[] = [
  bond(coup('Elan droit', 0.5, 0.4, 0.58, [1.5, 0.55], 0.05, recule(0.4, 'côté')), SE_LANCE),
  bond(coup('Elan gauche', 0.5, 0.4, 0.58, [1.5, 0.55], 0.05, recule(0.4, 'tour', true)), SE_LANCE),
  bond(coup('Elan final', 0.94, 0.34, 0.66, [1.8, 0], 0.17, recule(0.4, 'dessus')), { ...SE_LANCE, haut: 1.7 }),
]
/** À la lame, il s'accroupit, et il est déjà de l'autre côté : tous ceux qui étaient sur sa ligne sont coupés. */
export const TRAIT_DE_LAME: Coup = bond(coup('Lame trait', 1, 0.36, 0.72, [0, 0], 0.05, recule(0.2, 'secousse')), { arme: 0.13, vite: 62, haut: 0, encre: true })

/** Tous sauf le dernier se suivent en boucle. Le dernier les fait tous partir. */
export const D_UN_A_L_AUTRE: Readonly<Record<Exclude<Forme, 'lame'>, readonly Coup[]>> = { normale: AUX_POINGS, tentacules: AUX_TENTACULES }
export const TOUS_SPECIAUX: readonly Coup[] = [...AUX_POINGS, ...AUX_TENTACULES, TRAIT_DE_LAME]

/** Comment ils partent. Ils se relèvent, sauf ceux qui étaient sans défense. */
const LOIN = { genre: 'projette', plie: true, pousse: 9.5, monte: 5.2, vol: 'culbute' } as const
export const PARTENT: Effet = { ...LOIN, releve: true }
export const PARTENT_POUR_DE_BON: Effet = LOIN
