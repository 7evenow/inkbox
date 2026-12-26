import type { Evenement as EvenementDeLaBase } from '../../../src/simulation/evenements'

/** Ce qui n'arrive qu'à lui. Ses effets, ses bruits et son HUD y réagissent. */
export type EvenementDEssai = { nom: 'bond' }

export type Evenement = EvenementDeLaBase | EvenementDEssai
