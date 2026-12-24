export type NomDeCoup = 'Direct' | 'Crochet' | 'Retourne' | 'Uppercut' | 'Air direct' | 'Air pied' | 'Marteau'

/** Ce qu'un coup fait à celui qui le reçoit. `pousse` et `monte` : sa vitesse, loin du perso et vers le haut, en m/s. */
export type Effet =
  /** Il recule d'un pas. `miroir` : le coup vient de l'autre côté. */
  | { genre: 'encaisse'; miroir: boolean; pousse: number }
  /** Il reste en l'air, sans tomber, `monte` mètres plus haut. Plié en deux, ou cambré en arrière. */
  | { genre: 'suspend'; plie: boolean; pousse: number; monte: number; tourne: boolean }
  /** Il est projeté, et éclate en touchant le sol ou un mur. */
  | { genre: 'projette'; plie: boolean; pousse: number; monte: number }

export interface Coup {
  readonly nom: NomDeCoup
  /** Durée de l'animation, en secondes, et la part où il touche, comme `IMPACT` dans animations_combat.py. */
  readonly duree: number
  readonly touche: number
  /** À partir de là, le coup suivant peut partir. */
  readonly suite: number
  /** Au moment où il touche : la distance entre eux, et de combien il est au-dessus de sa cible, en mètres. */
  readonly distance: number
  readonly dessus: number
  /** Tout s'arrête un instant quand il touche, en secondes. */
  readonly arret: number
  readonly fort: boolean
  readonly effet: Effet
}

const coup = (nom: NomDeCoup, duree: number, touche: number, suite: number, [distance, dessus]: readonly [number, number], arret: number, effet: Effet): Coup => ({
  ...{ nom, duree, touche, suite, distance, dessus, arret, effet },
  fort: arret > 0.1,
})

/** Au sol : trois coups, chacun prend l'élan du précédent. Le dernier l'envoie au loin. */
export const AU_SOL: readonly Coup[] = [
  coup('Direct', 0.46, 0.3, 0.8, [1.23, 0], 0.06, { genre: 'encaisse', miroir: false, pousse: 1.6 }),
  coup('Crochet', 0.5, 0.32, 0.8, [0.99, 0], 0.06, { genre: 'encaisse', miroir: true, pousse: 1.6 }),
  coup('Retourne', 0.74, 0.4, 0.84, [1.13, 0], 0.12, { genre: 'projette', plie: true, pousse: 11, monte: 4.6 }),
]
/** Touche gardée : il l'envoie en l'air, et monte avec lui. */
export const UPPERCUT: Coup = coup('Uppercut', 0.66, 0.36, 0.78, [0.5, 0], 0.12, { genre: 'suspend', plie: false, pousse: 0, monte: 2.4, tourne: false })
/** En l'air : trois autres. Le dernier l'écrase au sol. */
export const EN_LAIR: readonly Coup[] = [
  coup('Air direct', 0.42, 0.3, 0.8, [1.12, -0.36], 0.06, { genre: 'suspend', plie: true, pousse: 1.4, monte: 0, tourne: false }),
  coup('Air pied', 0.56, 0.4, 0.84, [0.94, -0.22], 0.07, { genre: 'suspend', plie: false, pousse: 1.5, monte: 0.25, tourne: true }),
  coup('Marteau', 0.6, 0.42, 0.74, [0.68, 0.65], 0.14, { genre: 'projette', plie: false, pousse: 2.5, monte: -19 }),
]
