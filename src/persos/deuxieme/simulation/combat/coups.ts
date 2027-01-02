import type { Effet, Reaction } from '../../../../simulation/adversaires/effets'

/** Ses deux touches d'attaque : les poings, les coudes et le front d'un côté, les pieds et les genoux de l'autre. */
export type Attaque = 'poings' | 'pieds'
export type Membre = 'main' | 'coude' | 'tete' | 'pied' | 'genou'

/**
 * Où explose un coup : `jet`, ses deux mains la jettent sur l'autre ; `dessous`, au-dessus de lui ; `côté`, une seule la fait tourner autour de lui ;
 * `poing`, au creux de la main qui le cueille ; `fracas`, dans le sol, sous ses poings ; `talon`, sous son pied ; `encastre`, dans le mur, sous son poing.
 * Et en l'air : `décolle`, sous sa paume collée au sol ; `accélère`, derrière son poing ; `détone`, à bout portant, la paume sur lui ; `plonge`, ses deux mains vers le ciel ;
 * `soulève`, ses deux paumes sous lui ; `pousse`, une seule derrière elle.
 * `pivote` : une petite, de la main gauche sur le côté, qui la fait tourner sur elle-même.
 * `paumes` : ses deux paumes sur lui, droit devant elle, assez petite pour qu'on le voie partir.
 * Dans ses coups de grâce : `canon`, à bout portant, et tout ce qu'elle a part devant elle ; `météore`, pareil, mais vers le sol ; `cratère`, là où l'autre s'écrase.
 * Et quand elle contre : `heurt`, entre son poing et celui de l'autre ; `redresse`, sous ses deux paumes, et elle se relève d'un bloc ; `face`, à bout portant, le poing en pleine figure ; `dans son dos`, pareil, mais derrière elle : plus petite, elle éclate juste devant l'image ; `claque`, entre ses deux paumes, et tout autour d'elle.
 */
export type Souffle = 'jet' | 'dessous' | 'côté' | 'poing' | 'fracas' | 'talon' | 'encastre' | 'décolle' | 'accélère' | 'détone' | 'plonge' | 'soulève' | 'pousse' | 'heurt' | 'redresse' | 'face' | 'dans son dos' | 'claque' | 'paumes' | 'canon' | 'météore' | 'cratère' | 'pivote'

/** Un coup qui en prépare un autre dans le même geste. */
export interface Avant {
  /** Quand il touche, de 0 à 1. */
  readonly a: number
  /** De son autre main, ou de son autre pied. Et si ce n'est pas avec ce qui donne le vrai coup. */
  readonly autre?: true
  readonly membre?: Membre
  /** Ce qu'il lui fait, avant le vrai coup. Sans rien, il le secoue à peine. */
  readonly fait?: { readonly reaction: Reaction; readonly pousse: number }
  /** À cette distance de lui, et à cette hauteur, si ce ne sont pas celles du vrai coup. */
  readonly distance?: number
  readonly hauteur?: number
}

/** Un coup donné en l'air. */
export interface EnLAir {
  /** Quand elle le touche, elle est plus haut que lui de tant, en mètres. */
  readonly dessus: number
  /** Une explosion la fait passer au-dessus de lui avant de le frapper, plus haut encore de tant, en mètres. */
  readonly saute?: number
  /** Son explosion la renvoie elle aussi, en arrière et vers le haut, à ces vitesses, en m/s. */
  readonly recul?: readonly [arriere: number, haut: number]
  /** Elle descend sur lui jusqu'au sol : son geste en est là quand ils l'atteignent. */
  readonly jusquAuSol?: number
  /** Elle monte avec lui, d'un même élan. */
  readonly avec?: true
  /** Il le repousse sans le renvoyer au sol : elle peut encore l'y rejoindre. */
  readonly repousse?: true
}

/** Un coup que lui donne l'élan de ce qu'elle faisait. */
export interface Elance {
  /** Elle arrive sur lui à cette vitesse, en m/s. */
  readonly vitesse: number
  /** Elle passe à côté de lui, du côté opposé à son bras, de tant, en mètres. */
  readonly ecart?: number
  /**
   * Il ne l'arrête pas. Elle `file` encore, et renverse ceux qui sont sur sa route ; elle lui est passée `dessous`, et se retourne vers lui ; ou elle `surfe`, debout sur lui.
   * Sur tant de mètres, jusqu'à ce que son geste en soit à `a`.
   */
  readonly apres?: { readonly genre: 'file' | 'dessous' | 'surfe'; readonly loin: number; readonly a: number }
}

/** Un de ses coups. Tous existent des deux côtés, et tous finissent armés de l'autre : n'importe lequel suit n'importe lequel. */
export interface Coup {
  /** Son animation : voir `sources-perso/deuxieme/coups_poings.py`, `coups_pieds.py`, `coups_situations.py`, `coups_en_l_air.py`, `coups_elances.py` et `garde_et_contres.py`. */
  readonly nom: string
  readonly membre: Membre
  /** La durée de son geste, en secondes, et les moments où il touche et où le suivant peut partir, de 0 à 1. */
  readonly duree: number
  readonly touche: number
  readonly suite: number
  /** À cette distance de l'autre, et à cette hauteur sur lui, en mètres. */
  readonly distance: number
  readonly hauteur: number
  /** Tout s'arrête autant quand il touche, en secondes. Et de 0 à 1 : combien il pèse. */
  readonly arret: number
  readonly poids: number
  /** Ce qu'il fait à celui qui le prend, donné du côté droit. */
  readonly effet: Effet
  /** Avant de porter, il touche déjà à ces moments-là. */
  readonly avant?: readonly Avant[]
  /** Des deux mains, ou des deux pieds. */
  readonly deux?: true
  /** Il enfonce une garde. */
  readonly ouvre?: true
  /** Il part d'un appui un peu plus long. */
  readonly lourd?: true
  /** Ses explosions, et à quel moment de son geste, de 0 à 1. */
  readonly souffles?: readonly { readonly a: number; readonly genre: Souffle }[]
  /** Elle lui tourne autour, et le frappe dans le dos. */
  readonly contourne?: true
  /** Il est dans son dos : elle le frappe sans se retourner, et ne lui fait face qu'après. */
  readonly derriere?: true
  /** Celui qu'il envoie renverse les autres sur son passage. */
  readonly renverse?: true
  /** Son premier coup l'envoie dans le mur : elle l'y suit, ou l'attend, et il en revient. */
  readonly auMur?: 'le suit' | 'l’attend'
  /** Tous ceux qui sont à cette distance d'elle volent avec lui, en mètres. Et ce qu'il fait à eux, si ce n'est pas pareil. */
  readonly rayon?: number
  readonly auxAutres?: Effet
  /** S'il y en a un autre tout près, une explosion la jette sur lui, et elle lui donne ce coup-là. */
  readonly puis?: Coup
  readonly enLAir?: EnLAir
  readonly elance?: Elance
  /** Un contre : son geste commence par arrêter le coup de l'autre, à ce moment-là, quand il est à cette distance d'elle, en mètres. */
  readonly contre?: { readonly a: number; readonly loin: number }
  /** Il lui passe par-dessus : ensuite, elle se retourne vers lui. */
  readonly parDessus?: true
  /** Un de ses nouveaux coups (voir `coups-de-boxe.ts`) : il n'existe que de ce côté-là. `arme` : jusqu'à cette part du geste elle s'arme, après le membre part. De loin, elle s'arme en chemin, et frappe toujours aussi vite. `tourne` : avant de toucher, elle passe autour de l'autre, vers sa droite, de tant de radians. */
  readonly boxe?: { readonly cote: 'G' | 'D'; readonly arme: number; readonly monte: number; readonly tourne?: number }
  /** De petites explosions derrière un talon ou un coude, à ces moments du geste : c'est elles qui lancent le membre. */
  readonly claques?: readonly { readonly a: number; readonly ou: 'piedG' | 'piedD' | 'coudeG'; readonly taille: number }[]
  /** Un gros coup : il laisse des copies de son membre derrière lui, et son impact se dessine plein écran. */
  readonly grand?: true
}

/** Assez d'élan pour repartir de l'autre côté, sans jamais revenir en garde. */
const SUITE = 0.6

export const coup = (nom: string, membre: Membre, [duree, touche]: readonly [number, number], [distance, hauteur]: readonly [number, number], [arret, poids]: readonly [number, number], effet: Effet): Coup => ({ nom, membre, suite: SUITE, effet, duree, touche, distance, hauteur, arret, poids })
export const recule = (reaction: Reaction, pousse: number): Effet => ({ genre: 'encaisse', reaction, miroir: false, pousse })

/** Un tiers de seconde d'un coup au suivant, du premier au dernier. */
const SWING = coup('Grand swing', 'main', [0.5, 0.34], [1.22, 1.46], [0.085, 0.75], recule('tour', 2))
const CASSE_NEZ = coup('Casse nez', 'main', [0.5, 0.36], [1.3, 1.42], [0.07, 0.6], recule('visage', 1.8))
const CROCHET = coup('Crochet lourd', 'main', [0.54, 0.36], [1.22, 1.42], [0.085, 0.75], recule('côté', 2))
const COUDE_RETOURNE = coup('Coude retourne', 'coude', [0.54, 0.4], [1.12, 1.42], [0.09, 0.8], recule('tour', 1.6))
const DU_SOL = coup('Du sol', 'main', [0.56, 0.37], [1.3, 1], [0.09, 0.8], recule('visage', 1.8))
const COUDE_MARTEAU = coup('Coude marteau', 'coude', [0.56, 0.37], [1.06, 1.4], [0.095, 0.85], recule('dessus', 1.6))
const BATTE = coup('Batte', 'main', [0.54, 0.36], [1.2, 1.42], [0.095, 0.85], recule('tour', 2.4))
const COUP_DE_BOULE = coup('Coup de boule', 'tete', [0.46, 0.32], [1.36, 1.34], [0.09, 0.8], recule('visage', 2.2))
/** Le front contre lui, trois coups au corps : droite, gauche, et la droite de toutes ses forces. */
const MITRAILLE: Coup = { ...coup('Mitraille', 'main', [0.74, 0.54], [1.3, 1.08], [0.08, 0.7], recule('ventre', 2)), suite: 0.68, avant: [{ a: 0.16 }, { a: 0.32, autre: true }] }
const TIBIA_BAS = coup('Tibia bas', 'pied', [0.48, 0.4], [1.06, 0.55], [0.07, 0.6], recule('côté', 1.8))
const TIBIA_HAUT = coup('Tibia haut', 'pied', [0.5, 0.4], [1.2, 1.42], [0.08, 0.75], recule('tour', 2))
const TALON = coup('Talon lourd', 'pied', [0.56, 0.42], [1.14, 1.45], [0.095, 0.8], recule('dessus', 1.6))
const GENOU = coup('Genou au ventre', 'genou', [0.46, 0.35], [1.04, 1], [0.085, 0.7], recule('ventre', 2.2))
const RUADE = coup('Ruade', 'pied', [0.52, 0.38], [1.2, 1.15], [0.09, 0.75], recule('fort', 2.6))
/** La semelle en plein torse : elle passe à travers une garde. */
export const SEMELLE: Coup = { ...coup('Semelle', 'pied', [0.5, 0.4], [1.24, 1.1], [0.09, 0.75], recule('fort', 3)), ouvre: true }

/** Une explosion la fait passer dans son dos. */
const contourne = (un: Coup): Coup => ({ ...un, contourne: true, souffles: [{ a: 0.1, genre: 'côté' }] })
const DANS_LE_DOS = contourne(coup('Dans le dos', 'genou', [0.52, 0.52], [0.96, 1], [0.1, 0.85], recule('visage', 2)))
const DANS_LES_REINS = contourne(coup('Dans les reins', 'main', [0.56, 0.52], [1.28, 1], [0.1, 0.85], recule('visage', 2)))

// Ceux qui finissent un enchaînement : elle y met tout ce qu'elle a, et ses explosions avec.
export const ECRASE: Coup = { ...coup('Ecrase', 'main', [0.84, 0.54], [1.08, 1.3], [0.12, 1], { genre: 'projette', plie: false, pousse: 0.6, monte: -14 }), suite: 0.76, deux: true, souffles: [{ a: 0.13, genre: 'dessous' }, { a: 0.54, genre: 'fracas' }] }
const TORPILLE: Coup = { ...coup('Torpille', 'main', [0.8, 0.42], [1.5, 1.42], [0.12, 1], { genre: 'projette', plie: false, pousse: 15, monte: 3.4, vol: 'vrille' }), suite: 0.74, souffles: [{ a: 0.24, genre: 'jet' }], renverse: true }
const BALAYETTE: Coup = { ...coup('Balayette', 'pied', [0.68, 0.42], [1.12, 0.25], [0.12, 0.9], { genre: 'fauche', pousse: 1.6 }), suite: 0.72 }
const BOULET: Coup = { ...coup('Boulet', 'pied', [0.8, 0.4], [1.24, 1.3], [0.12, 1], { genre: 'projette', plie: true, pousse: 17, monte: 4.4, vol: 'culbute' }), suite: 0.72, deux: true, souffles: [{ a: 0.22, genre: 'jet' }], renverse: true }

/**
 * Ses coups lourds, un par touche, d'un appui un peu plus long. Tous deux enfoncent une garde.
 * Le poing part du sol, le cueille au ventre, et une explosion au creux de la main l'envoie en l'air : elle peut l'y rejoindre. Les pieds, c'est elle qu'une explosion jette : l'autre valse au loin, et elle peut le rattraper au vol.
 */
export const LOURDS: Readonly<Record<Attaque, Coup>> = {
  poings: { ...coup('Arrache', 'main', [0.74, 0.38], [1.2, 1.05], [0.13, 1], { genre: 'suspend', plie: true, pousse: 1.2, monte: 3.1, tourne: false }), suite: 0.64, lourd: true, ouvre: true, souffles: [{ a: 0.38, genre: 'poing' }] },
  pieds: { ...BOULET, lourd: true, ouvre: true, effet: { ...BOULET.effet, monte: 6.4, releve: true } as Effet },
}

/**
 * Ses enchaînements : un par ligne, dans l'ordre où elle les prend. Le même rang se lit pour les deux touches, qu'il mélange comme il veut : chaque coup part de la fin de n'importe quel autre.
 * Chacun prépare le suivant : au ventre, il se plie, et le coude lui tombe sur la nuque, ou un poing remonte du sol. Le dernier finit l'autre.
 */
const ENCHAINEMENTS: readonly Readonly<Record<Attaque, readonly Coup[]>>[] = [
  { poings: [SWING, COUDE_RETOURNE, MITRAILLE, DU_SOL, ECRASE], pieds: [TIBIA_BAS, TIBIA_HAUT, GENOU, DANS_LE_DOS, BOULET] },
  { poings: [CASSE_NEZ, COUP_DE_BOULE, CROCHET, DANS_LES_REINS, TORPILLE], pieds: [SEMELLE, TIBIA_BAS, GENOU, TALON, BALAYETTE] },
  { poings: [CROCHET, DU_SOL, BATTE, COUDE_MARTEAU, ECRASE], pieds: [RUADE, TIBIA_BAS, TIBIA_HAUT, DANS_LE_DOS, BALAYETTE] },
  { poings: [CASSE_NEZ, MITRAILLE, COUDE_MARTEAU, DU_SOL, TORPILLE], pieds: [TIBIA_HAUT, RUADE, GENOU, TALON, BOULET] },
]

/** Combien de coups dans un enchaînement, avec celui qui le finit. */
export const LONGUEUR = 5

/** Son coup à ce rang de cet enchaînement. */
export const leCoup = (enchainement: number, attaque: Attaque, rang: number): Coup => ENCHAINEMENTS[enchainement % ENCHAINEMENTS.length]![attaque][rang]!

/** Tous ceux de ses enchaînements, une fois chacun, et ses coups lourds. */
export const COUPS_ENCHAINES: readonly Coup[] = [...new Set([...ENCHAINEMENTS.flatMap(({ poings, pieds }) => [...poings, ...pieds]), LOURDS.poings])]

/** Ce qu'il fait à l'autre, du côté où elle le donne. `fin` : l'autre n'a plus rien, il ne s'en relèvera pas. */
export function effetDe({ effet }: Coup, aGauche: boolean, fin: boolean): Effet {
  if (effet.genre === 'encaisse') return { ...effet, miroir: aGauche }
  if (!fin || effet.genre !== 'projette') return effet
  const { releve: _, ...sansRetour } = effet
  return sansRetour
}
