export type NomDeCoup =
  | 'Gauche'
  | 'Direct'
  | 'Crochet'
  | 'Revers'
  | 'Foie'
  | 'Genou'
  | 'Pied'
  | 'Haut'
  | 'Talon'
  | 'Roue'
  | 'Rafale'
  | 'Genou saute'
  | 'Coude'
  | 'Retourne'
  | 'Salto marteau'
  | 'Appui'
  | 'Boulet'
  | 'Repousse'
  | 'Balayage'
  | 'Tornade'
  | 'Lasso'
  | 'Uppercut'
  | 'Soleil'
  | 'Air direct'
  | 'Air revers'
  | 'Air fleche'
  | 'Marteau'
  | 'Air pied'
  | 'Air helice'
  | 'Air talon'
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
  | 'Lame guillotine'
  | 'Lame croissant'
  | 'Lame geyser'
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
  | 'Paume'
  | 'Fronde'
  | 'Attrape'
  | 'Cyclone'
  | 'Fouet pieds'
  | 'Fouet poing'
  | 'Fouet lame'
  | 'Chute poing'
  | 'Chute lame'
  | 'Chute massue'
  | 'Mur pied'
  | 'Glisse fauche'
  | 'Encre belier'
  | 'Trait poing'
  | 'Trait coude'
  | 'Trait pied'
  | 'Trait crochet'
  | 'Trait final'
  | 'Elan droit'
  | 'Elan gauche'
  | 'Elan final'
  | 'Lame trait'
  | 'Riposte coude'
  | 'Riposte paumes'
  | 'Riposte helice'
  | 'Riposte epaule'
  | 'Riposte croissant'
  | 'Riposte cercle'
  | 'Riposte belier'
  | 'Riposte arrache'
  | 'Riposte ras'
  | 'Final dragon'
  | 'Final envol'
  | 'Final comete'
  | 'Final traine'
  | 'Final fleau'
  | 'Final dechire'
  | 'Final poigne'
  | 'Final tempete'
  | 'Final couperet'
  | 'Final demesure'
  | 'Final eclair'

/** Ce qu'il fait tant qu'il retient un coup lourd. */
export type NomDeCharge = 'Charge guillotine' | 'Charge croissant' | 'Charge geyser' | 'Charge paume' | 'Charge fronde' | 'Charge battage' | 'Charge cyclone'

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
  /** Il est projeté, et éclate en touchant le sol ou un mur. `releve` : il reste sonné sur le dos, puis se relève. */
  | { genre: 'projette'; plie: boolean; pousse: number; monte: number; vol?: Vol; releve?: true }
  /** Ses jambes partent : il tombe à plat dos. `releve` : le même. */
  | { genre: 'fauche'; pousse: number; releve?: true }
  /** Coupé en deux. `angle` : 0 de haut en bas, 90 à plat, vu par le perso, en degrés. Ses moitiés s'écartent à `ecarte` m/s. */
  | { genre: 'fend'; angle: number; pousse: number; monte: number; ecarte: number }
  /** Tranché net, il se raidit : il ne le sait pas encore. Un instant après, il s'ouvre d'un coup et s'envole. `apres` : après ce temps-là, en secondes. */
  | { genre: 'tranche'; pousse: number; apres?: number }
  /** Il n'en reste que de l'encre : il se défait là, dans la pose où il est. */
  | { genre: 'eclate'; pousse: 0 }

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
  /** Quelque chose le lance : il file à cette vitesse, plus vite que d'habitude. En m/s. */
  readonly vite?: number
  /** Il se laisse tomber sur le sol, et touche quand il y est : voir `elan.ts`. */
  readonly plonge?: true
  /** Un coup spécial : il s'arme ce temps-là, en secondes, puis bondit jusqu'à elle à cette vitesse, en m/s, en arc de tant de mètres. `encre` : on ne voit de lui qu'un trait. Voir `traversee.ts`. */
  readonly bond?: { readonly arme: number; readonly vite: number; readonly haut: number; readonly encre: boolean }
  /** Tout s'arrête un instant quand il touche, en secondes. */
  readonly arret: number
  readonly fort: boolean
  readonly effet: Effet
  /** Il ouvre une garde. `perce` : aucune garde ne l'arrête. */
  readonly casse?: true
  readonly perce?: true
  /** Un coup lourd : tant que la touche est gardée, il fait d'abord ce geste-là. Assez longtemps, le coup devient `plein`. `recule` : de combien il recule en le chargeant, en mètres. */
  readonly charge?: { readonly geste: NomDeCharge; readonly plein: Coup; readonly recule?: number }
  /** Touche gardée, il va chercher sa cible jusque-là, en mètres. */
  readonly loin?: number
  /** Il s'envole avec elle, de tant de mètres. */
  readonly envole?: number
  /** Ce qu'il envoie droit devant lui au moment où il touche. */
  readonly onde?: Lance
  /** Une rafale : il touche encore, à ces parts du geste. Chaque fois avec son propre effet. */
  readonly encore?: readonly Encore[]
  /** Il touche aussi tous ceux qui sont à cette distance de lui, à cet angle de chaque côté. `cote` : de combien il les emporte vers sa gauche. `surElle` : autour de sa cible, et non de lui. */
  readonly zone?: { readonly rayon: number; readonly angle: number; readonly cote: number; readonly surElle?: true }
}

/** Un croissant d'encre qui file à plat, ou des lames qui sortent du sol l'une après l'autre. Voir `ondes.ts`. */
export interface Lance {
  readonly genre: 'croissant' | 'geyser'
  /** Jusqu'où, en mètres, à quelle vitesse, en m/s, et ce qu'il emporte de chaque côté, en mètres. */
  readonly loin: number
  readonly vite: number
  readonly large: number
  readonly effet: Effet
}

/** Tout autour de lui. */
export const AUTOUR = Math.PI
/** Un arrêt plus long que ça : c'est un coup fort. En secondes. */
export const FORT = 0.1
/** Quand il enchaîne, son geste commence déjà à cette part de son élan : il va droit d'un coup à l'autre, sans revenir en garde. */
export const DEJA_ARME = 0.4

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
/** Il le garde en l'air. */
const garde = (pousse: number, monte: number, comment?: 'plié' | 'tourne'): Effet => ({ genre: 'suspend', plie: comment === 'plié', pousse, monte, tourne: comment === 'tourne' })

/**
 * À mains nues, les coups les plus courts de tous, et un rythme égal d'un bout à l'autre : à peine plus d'un quart de seconde de l'un au suivant.
 * Un poing, puis l'autre : celui qui vient de passer a déjà armé le suivant. Le gauche, le droit, le crochet du gauche, le revers du droit en tournant, le gauche au foie.
 */
const GAUCHE = coup('Gauche', 0.36, 0.28, 0.66, [1.32, 0], 0.045, recule(1, 'secousse'))
const DIRECT = coup('Direct', 0.42, 0.3, 0.6, [1.42, 0], 0.055, recule(1.6, 'visage'))
const CROCHET = coup('Crochet', 0.46, 0.34, 0.6, [1.22, 0], 0.06, recule(1.6, 'côté', true))
export const REVERS = coup('Revers', 0.54, 0.4, 0.6, [1.2, 0], 0.07, recule(1.8, 'tour', true))
export const FOIE = coup('Foie', 0.5, 0.36, 0.62, [1.16, 0], 0.07, recule(1.2, 'ventre'))
/** Et ceux qui ferment un enchaînement. Il lui attrape la tête, et la ramène sur son genou. */
export const GENOU = coup('Genou', 0.54, 0.38, 0.62, [0.7, 0], 0.09, recule(2.4, 'visage'))
/** La jambe tendue comme un piston, à la tête, en hache, ou en faisant la roue. */
const PIED = coup('Pied', 0.56, 0.38, 0.62, [1.06, 0], 0.09, recule(4.2, 'fort'))
const HAUT = coup('Haut', 0.58, 0.4, 0.62, [0.98, 0], 0.09, recule(2.4, 'tour'))
export const TALON = coup('Talon', 0.62, 0.44, 0.66, [0.92, 0], 0.1, recule(1.4, 'dessus'))
export const ROUE = coup('Roue', 0.7, 0.46, 0.68, [1, 0], 0.1, recule(1.6, 'dessus'))
/** Cinq coups de poing à la suite, puis un pas immense et le droit avec tout son poids. */
const PETIT_POING = 0.025
export const RAFALE: Coup = {
  ...coup('Rafale', 0.86, 0.13, 0.8, [1.28, 0], PETIT_POING, recule(0.5, 'secousse')),
  encore: [
    { a: 0.22, arret: PETIT_POING, effet: recule(0.5, 'secousse', true) },
    { a: 0.31, arret: PETIT_POING, effet: recule(0.5, 'secousse') },
    { a: 0.4, arret: PETIT_POING, effet: recule(0.5, 'secousse', true) },
    { a: 0.49, arret: PETIT_POING, effet: recule(0.5, 'secousse') },
    { a: 0.68, arret: 0.11, effet: recule(4.4, 'fort') },
  ],
}

/** Au sol, trois ou quatre coups, puis une fin. À chaque fois une autre suite, et chaque coup part d'où finit celui d'avant. */
export const SUITES: readonly (readonly Coup[])[] = [
  [GAUCHE, DIRECT, CROCHET, GENOU],
  [GAUCHE, DIRECT, REVERS, HAUT],
  [DIRECT, FOIE, RAFALE],
  [GAUCHE, DIRECT, CROCHET, TALON],
  [DIRECT, REVERS, PIED],
  [GAUCHE, DIRECT, ROUE],
]
/** Le premier coup, quand l'autre est loin, ou dans son dos. */
export const GENOU_SAUTE = coup('Genou saute', 0.62, 0.4, 0.84, [0.83, 0], 0.11, recule(3.2, 'fort'))
export const COUDE = coup('Coude', 0.56, 0.42, 0.8, [1.05, 0], 0.11, recule(1.6, 'tour'))

/** Pour finir, chacun son tour. */
export const APPUI = coup('Appui', 0.86, 0.36, 0.9, [0.91, 0], 0.11, { genre: 'projette', plie: true, pousse: 10, monte: 3.4, vol: 'culbute' })
export const FINS: readonly Coup[] = [
  coup('Salto marteau', 0.76, 0.54, 0.84, [1.25, 0], 0.15, { genre: 'projette', plie: false, pousse: 0.8, monte: -14 }),
  coup('Retourne', 0.74, 0.4, 0.84, [1.13, 0], 0.12, { genre: 'projette', plie: true, pousse: 11, monte: 4.6, vol: 'vrille' }),
  coup('Boulet', 0.82, 0.44, 0.76, [1.62, 0], 0.16, { genre: 'projette', plie: true, pousse: 15, monte: 3, vol: 'culbute' }),
  APPUI,
]
/** Pour finir, quand un mur est derrière l'autre, quand ils sont plusieurs autour de lui, et avec le fouet. */
export const REPOUSSE = coup('Repousse', 0.66, 0.36, 0.88, [1.3, 0], 0.11, { genre: 'projette', plie: true, pousse: 12, monte: 2.4 })
/** Sa jambe fait tout le tour : ceux qui sont autour de lui tombent tous. */
export const BALAYAGE: Coup = { ...coup('Balayage', 0.76, 0.46, 0.88, [0.88, 0], 0.12, { genre: 'fauche', pousse: 2.2 }), zone: { rayon: 2.3, angle: AUTOUR, cote: 0 } }
/** Ou bien il plonge sur ses mains et tourne, la tête en bas, les jambes grandes ouvertes : ils volent tous. */
export const TORNADE: Coup = { ...coup('Tornade', 1.08, 0.34, 0.86, [0.95, 0], 0.12, { genre: 'projette', plie: true, pousse: 7.5, monte: 4.4, vol: 'vrille' }), zone: { rayon: 2.4, angle: AUTOUR, cote: 0.6 } }
export const FINS_DANS_LE_TAS: readonly Coup[] = [BALAYAGE, TORNADE]
export const LASSO = coup('Lasso', 1.16, 0.74, 0.86, [2.4, 0], 0, { genre: 'projette', plie: true, pousse: 17, monte: 0 })

/** Touche gardée : il l'envoie en l'air, et monte avec lui. Derrière son poing, ou d'un salto arrière, le pied sous son menton : chacun son tour. */
export const LANCEURS: readonly Coup[] = [
  { ...coup('Uppercut', 0.66, 0.36, 0.62, [0.5, 0], 0.12, garde(0, 2.4)), casse: true, envole: 2.1 },
  { ...coup('Soleil', 0.7, 0.36, 0.62, [0.72, 0], 0.13, garde(0.3, 2.5, 'tourne')), casse: true, envole: 2.1 },
]
/**
 * En l'air, chaque coup renvoie l'autre assez loin pour qu'il file derrière lui, et chacun a sa ligne. Une fois les poings : droit devant, en tournant,
 * vers le ciel, vers le sol. Une fois les pieds : couché derrière son talon, en hélice, et la roue qui l'écrase. Le rythme est celui du sol.
 */
export const EN_LAIR: readonly (readonly Coup[])[] = [
  [
    coup('Air direct', 0.38, 0.3, 0.64, [1.2, -0.1], 0.055, garde(4.2, 0.1)),
    coup('Air revers', 0.5, 0.38, 0.64, [1, -0.1], 0.06, garde(4, 0.15, 'tourne')),
    { ...coup('Air fleche', 0.46, 0.36, 0.64, [0.75, -0.35], 0.08, garde(2, 1.2)), envole: 0.5 },
    coup('Marteau', 0.62, 0.4, 0.8, [0.95, 0.5], 0.14, { genre: 'projette', plie: false, pousse: 2.5, monte: -21 }),
  ],
  [
    coup('Air pied', 0.48, 0.36, 0.64, [0.95, 0.1], 0.06, garde(4.4, 0.15, 'plié')),
    {
      ...coup('Air helice', 0.72, 0.2, 0.74, [0.92, 0.05], 0.03, garde(1, 0.12)),
      encore: [
        { a: 0.38, arret: 0.03, effet: garde(1, 0.12) },
        { a: 0.56, arret: 0.07, effet: garde(3.4, 0.3, 'tourne') },
      ],
    },
    coup('Air talon', 0.62, 0.46, 0.8, [0.74, 0.3], 0.15, { genre: 'projette', plie: false, pousse: 2, monte: -21 }),
  ],
]

/** Tous ceux de sa forme normale, pour leur donner une image. */
export const COUPS: readonly Coup[] = [...new Set([...SUITES.flat(), GENOU_SAUTE, COUDE, ...FINS, REPOUSSE, ...FINS_DANS_LE_TAS, LASSO, ...LANCEURS, ...EN_LAIR.flat()])]
