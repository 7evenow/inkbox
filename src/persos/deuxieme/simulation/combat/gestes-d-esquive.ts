import type { Jeu } from '../jeu'

/**
 * Un geste d'esquive, et sa durée en secondes. Ce qui la jette explose à `a`, de 0 à 1 : la paume du côté qu'elle quitte, ou les deux.
 * À partir de `libre`, un coup, un bond, un saut ou une autre esquive peuvent partir. `deCote` : elle quitte leur ligne, et ne cache plus l'autre.
 * `rase` : elle glisse sur ses semelles, et ne quitte jamais le sol.
 */
export interface GesteDEsquive {
  readonly nom: string
  readonly duree: number
  readonly a: number
  readonly libre: number
  readonly deux?: true
  readonly deCote?: true
  readonly rase?: true
}

// Quatre poses dessinées dans Blender (`esquive-poses`), une image chacune : c'est sa route et ses explosions qui les font vivre.
const SAUTEE: GesteDEsquive = { nom: 'Esquive sautee', duree: 0.42, a: 0, libre: 0.6, deCote: true }
const GLISSEE: GesteDEsquive = { nom: 'Esquive glissee', duree: 0.42, a: 0, libre: 0.6, deCote: true, rase: true }
export const EN_ARRIERE: GesteDEsquive = { nom: 'Esquive arriere', duree: 0.42, a: 0, libre: 0.6, deux: true }
export const EN_AVANT: GesteDEsquive = { nom: 'Esquive lancee', duree: 0.4, a: 0, libre: 0.6, deux: true }
export const DESSINEES: readonly GesteDEsquive[] = [SAUTEE, GLISSEE, EN_ARRIERE, EN_AVANT]

/** De côté : au sol, le plus souvent elle glisse sur ses pieds, et parfois elle se jette. En l'air, elle se jette toujours. */
export function deCote({ corps, pouvoirs }: Jeu): GesteDEsquive {
  return corps.auSol && pouvoirs.varier(0, 100) < pouvoirs.reglages.combat.glissee ? GLISSEE : SAUTEE
}
