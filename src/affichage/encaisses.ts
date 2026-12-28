import { type Encaissement, ETENDU, RELEVE } from '../simulation/mouvements/encaisser'
import type { Animations } from './animations'

/** Le geste que montre celui qui encaisse, et où il en est, de 0 à 1. Les clips sont dans le `encaisses.glb` de chaque perso. */
export interface ChocAVoir {
  readonly nom: string
  readonly place: number
}

export const MIROIR = ' (miroir)'
const SUR_SES_PIEDS = { devant: 'Choc recul', dos: 'Choc dos', cote: 'Choc cote' } as const
const EN_L_AIR = { bascule: 'Choc bascule', envol: 'Choc envol', balayage: 'Choc balaye' } as const

/** Tous ces gestes, à déclarer par le perso qui les fait. */
export const GESTES_DE_CHOC: readonly string[] = [...Object.values(SUR_SES_PIEDS), ...Object.values(EN_L_AIR), 'Choc au sol', 'Choc releve', `Choc cote${MIROIR}`, `Choc balaye${MIROIR}`]

/** `vy` : sa vitesse vers le haut. En l'air, c'est sa chute qui mène le geste, pas le temps. */
export function chocAVoir(choc: Encaissement, vy: number): ChocAVoir {
  const { sorte, de, miroir, phase, depuis } = choc
  const tourne = (nom: string) => (miroir && de === 'cote' ? nom + MIROIR : nom)
  const part = (duree: number) => Math.min(1, depuis / duree)
  if (phase === 'debout') return { nom: tourne(SUR_SES_PIEDS[de]), place: part(choc.debout) }
  if (phase === 'sol') return { nom: 'Choc au sol', place: part(ETENDU) }
  if (phase === 'releve') return { nom: 'Choc releve', place: part(RELEVE) }
  // Une chute qui a fini par les pics ou le balayage n'a qu'un geste : celui du départ.
  return { nom: tourne(EN_L_AIR[sorte === 'coup' ? 'bascule' : sorte]), place: choc.chute(vy) }
}

/** Le temps de passer au geste d'un choc, à celui de sa phase suivante, et d'en sortir, en secondes. */
const [FRAPPE, ENCHAINE, SE_REMET] = [0.05, 0.09, 0.18]

/** Ce qui fond l'un dans l'autre les gestes d'un choc : ce qu'il montrait à l'image d'avant. */
export class FonduDesChocs {
  private avant: string | null = null

  oublier(): void {
    this.avant = null
  }

  passer(animations: Animations, nom: string | null): void {
    if (nom !== this.avant) animations.couper(nom === null ? SE_REMET : this.avant === null ? FRAPPE : ENCHAINE)
    this.avant = nom
  }
}
