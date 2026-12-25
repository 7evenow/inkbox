export type NomDeCoup =
  | 'Direct'
  | 'Crochet'
  | 'Revers'
  | 'Genou'
  | 'Pied'
  | 'Genou saute'
  | 'Coude'
  | 'Retourne'
  | 'Salto marteau'
  | 'Appui'
  | 'Repousse'
  | 'Balayage'
  | 'Lasso'
  | 'Uppercut'
  | 'Air direct'
  | 'Air pied'
  | 'Marteau'
  | 'Lame taille'
  | 'Lame revers'
  | 'Lame estoc'
  | 'Lame remonte'
  | 'Lame ruee'
  | 'Lame vrille'
  | 'Lame hachure'
  | 'Lame fendoir'
  | 'Lame eclair'
  | 'Lame moisson'
  | 'Lame air taille'
  | 'Lame air vrille'
  | 'Lame air roue'
  | 'Lame plongeon'
  | 'Fouette'
  | 'Fouette revers'
  | 'Claque'
  | 'Mitraille'
  | 'Pique'
  | 'Ciseaux'
  | 'Toupie'
  | 'Pieux'
  | 'Couronne'
  | 'Harpon'
  | 'Echasses'
  | 'Air fouet'
  | 'Air ciseaux'
  | 'Massue'
  | 'Attrape'

/** Où un coup le prend : sa tête part de côté, ou en arrière ; il se plie en deux ; il tourne sur lui-même ; il s'effondre ; il tressaute ; il s'envole et glisse sur ses pieds. */
export type Reaction = 'côté' | 'visage' | 'ventre' | 'tour' | 'dessus' | 'secousse' | 'fort'
/** Projeté, il tourne : sur lui-même comme une vrille, ou cul par-dessus tête. */
export type Vol = 'vrille' | 'culbute'

/** Ce qu'un coup fait à celui qui le reçoit. `pousse` et `monte` : sa vitesse, loin du perso et vers le haut, en m/s. */
export type Effet =
  /** Il reste debout. `miroir` : le coup vient de l'autre côté. */
  | { genre: 'encaisse'; reaction: Reaction; miroir: boolean; pousse: number }
  /** Il reste en l'air, sans tomber, `monte` mètres plus haut. Plié en deux, ou cambré en arrière. */
  | { genre: 'suspend'; plie: boolean; pousse: number; monte: number; tourne: boolean }
  /** Il est projeté, et éclate en touchant le sol ou un mur. */
  | { genre: 'projette'; plie: boolean; pousse: number; monte: number; vol?: Vol }
  /** Ses jambes partent : il tombe à plat dos. */
  | { genre: 'fauche'; pousse: number }
  /** Tranché net, il se raidit : il ne le sait pas encore. Un instant après, il s'ouvre d'un coup et s'envole. */
  | { genre: 'tranche'; pousse: number }

export interface Coup {
  readonly nom: NomDeCoup
  /** Durée de l'animation, en secondes, et la part où il touche, comme `IMPACT` dans les fichiers animations_*.py de sources-perso/combat. */
  readonly duree: number
  readonly touche: number
  /** À partir de là, le coup suivant peut partir. */
  readonly suite: number
  /** Au moment où il touche : la distance entre eux, et de combien il est au-dessus de sa cible, en mètres. Négative : il l'a traversée. `pres` : un coup qui porte aussi de plus près, jusque-là. */
  readonly distance: number
  readonly pres?: number
  readonly dessus: number
  /** Il ne s'élance qu'à cette part de sa préparation. Avant, il ne bouge pas. */
  readonly attend?: number
  /** Il ne va pas à elle : son tentacule l'accroche à cette part du geste, et l'amène à lui juste quand il frappe. */
  readonly accroche?: number
  /** Tout s'arrête un instant quand il touche, en secondes. */
  readonly arret: number
  readonly fort: boolean
  readonly effet: Effet
  /** Il ouvre une garde. `perce` : aucune garde ne l'arrête. */
  readonly casse?: true
  readonly perce?: true
  /** Tant que la touche est gardée, il reste armé à cette part du geste. Assez longtemps, il devient `plein`. */
  readonly charge?: { readonly a: number; readonly plein: Coup }
  /** Une rafale : il touche encore, à ces parts du geste. Chaque fois avec son propre effet. */
  readonly encore?: readonly Encore[]
  /** Il touche aussi tous ceux qui sont à cette distance de lui, à cet angle de chaque côté. `cote` : de combien il les emporte vers sa gauche. */
  readonly zone?: { readonly rayon: number; readonly angle: number; readonly cote: number }
}

/** Un arrêt plus long que ça : c'est un coup fort. En secondes. */
export const FORT = 0.1

/** Un des coups d'une rafale, après le premier. */
export interface Encore {
  readonly a: number
  readonly arret: number
  readonly effet: Effet
}

export const coup = (nom: NomDeCoup, duree: number, touche: number, suite: number, [distance, dessus]: readonly [number, number], arret: number, effet: Effet): Coup => ({
  ...{ nom, duree, touche, suite, distance, dessus, arret, effet },
  fort: arret > FORT,
})
export const recule = (pousse: number, reaction: Reaction, miroir = false): Effet => ({ genre: 'encaisse', reaction, miroir, pousse })

const DIRECT = coup('Direct', 0.46, 0.3, 0.8, [1.23, 0], 0.06, recule(1.6, 'visage'))
const CROCHET = coup('Crochet', 0.5, 0.32, 0.8, [0.99, 0], 0.06, recule(1.6, 'côté', true))
const REVERS = coup('Revers', 0.5, 0.36, 0.76, [0.94, 0], 0.06, recule(1.6, 'tour', true))
/** Il lui attrape la tête, et la ramène sur son genou. */
export const GENOU = coup('Genou', 0.54, 0.38, 0.78, [0.68, 0], 0.09, recule(2.4, 'visage'))
const PIED = coup('Pied', 0.58, 0.4, 0.8, [0.86, 0], 0.08, recule(4, 'fort'))

/** Au sol, trois coups, puis une fin. À chaque fois une autre suite. */
export const SUITES: readonly (readonly Coup[])[] = [
  [DIRECT, CROCHET, GENOU],
  [DIRECT, REVERS, PIED],
  [CROCHET, REVERS, GENOU],
  [REVERS, CROCHET, PIED],
]
/** Le premier coup, quand l'autre est loin, ou dans son dos. */
export const GENOU_SAUTE = coup('Genou saute', 0.62, 0.4, 0.84, [0.83, 0], 0.11, recule(3.2, 'fort'))
export const COUDE = coup('Coude', 0.56, 0.42, 0.8, [1.05, 0], 0.11, recule(1.6, 'tour'))

/** Pour finir, chacun son tour. */
export const APPUI = coup('Appui', 0.86, 0.36, 0.9, [0.91, 0], 0.11, { genre: 'projette', plie: true, pousse: 10, monte: 3.4, vol: 'culbute' })
export const FINS: readonly Coup[] = [
  coup('Salto marteau', 0.94, 0.54, 0.84, [1.25, 0], 0.15, { genre: 'projette', plie: false, pousse: 0.8, monte: -14 }),
  coup('Retourne', 0.74, 0.4, 0.84, [1.13, 0], 0.12, { genre: 'projette', plie: true, pousse: 11, monte: 4.6, vol: 'vrille' }),
  APPUI,
]
/** Pour finir, quand un mur est derrière l'autre, quand ils sont plusieurs autour de lui, et avec le fouet. */
export const REPOUSSE = coup('Repousse', 0.66, 0.36, 0.88, [1.3, 0], 0.11, { genre: 'projette', plie: true, pousse: 12, monte: 2.4 })
/** Sa jambe fait tout le tour : ceux qui sont autour de lui tombent tous. */
export const BALAYAGE: Coup = { ...coup('Balayage', 0.76, 0.46, 0.88, [0.88, 0], 0.12, { genre: 'fauche', pousse: 2.2 }), zone: { rayon: 2.3, angle: Math.PI, cote: 0 } }
export const LASSO = coup('Lasso', 1.16, 0.74, 0.86, [2.4, 0], 0, { genre: 'projette', plie: true, pousse: 17, monte: 0 })

/** Touche gardée : il l'envoie en l'air, et monte avec lui. */
export const UPPERCUT: Coup = { ...coup('Uppercut', 0.66, 0.36, 0.78, [0.5, 0], 0.12, { genre: 'suspend', plie: false, pousse: 0, monte: 2.4, tourne: false }), casse: true }
/** En l'air : trois autres. Le dernier l'écrase au sol. */
export const EN_LAIR: readonly Coup[] = [
  coup('Air direct', 0.42, 0.3, 0.8, [1.12, -0.36], 0.06, { genre: 'suspend', plie: true, pousse: 1.4, monte: 0, tourne: false }),
  coup('Air pied', 0.56, 0.4, 0.84, [0.94, -0.22], 0.07, { genre: 'suspend', plie: false, pousse: 1.5, monte: 0.25, tourne: true }),
  coup('Marteau', 0.6, 0.42, 0.74, [0.68, 0.65], 0.14, { genre: 'projette', plie: false, pousse: 2.5, monte: -19 }),
]

/** Tous ceux de sa forme normale, pour leur donner une image. */
export const COUPS: readonly Coup[] = [...new Set([...SUITES.flat(), GENOU_SAUTE, COUDE, ...FINS, REPOUSSE, BALAYAGE, LASSO, UPPERCUT, ...EN_LAIR])]
