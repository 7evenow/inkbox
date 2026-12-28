import type { Perso } from './perso'

/** Quelqu'un qui joue dans une cinématique : son corps, et ce qui bouge sur lui une fois sa pose écrite. */
export interface Figurant {
  readonly corps: Perso
  /** À appeler une fois la pose choisie : ses étoffes, ses mèches. */
  apres?(dt: number): void
  /** Il change d'endroit d'un coup : rien ne doit traîner derrière lui. */
  oublier?(): void
}
