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
