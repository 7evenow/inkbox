import type { Effet, Reaction } from '../../../../simulation/adversaires/effets'

/** Ses deux touches d'attaque : les poings et les coudes d'un côté, les pieds et les genoux de l'autre. */
export type Attaque = 'poings' | 'pieds'
export type Membre = 'main' | 'coude' | 'pied' | 'genou'

/** Un de ses coups. Tous existent des deux côtés, et tous finissent armés de l'autre : n'importe lequel suit n'importe lequel. */
export interface Coup {
  /** Son animation : voir `sources-perso/deuxieme/animations_bagarre.py`. */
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
  /** Il enfonce une garde. */
  readonly ouvre?: true
}

type Mesures = Pick<Coup, 'duree' | 'touche' | 'distance' | 'hauteur' | 'arret' | 'poids'>

/** Assez d'élan pour repartir de l'autre côté, sans attendre d'être revenue en garde. */
const SUITE = 0.62

const coup = (nom: string, membre: Membre, mesures: Mesures, effet: Effet): Coup => ({ nom, membre, suite: SUITE, effet, ...mesures })
const recule = (reaction: Reaction, pousse: number): Effet => ({ genre: 'encaisse', reaction, miroir: false, pousse })

const DROITE = coup('Droite', 'main', { duree: 0.5, touche: 0.34, distance: 1.3, hauteur: 1.42, arret: 0.075, poids: 0.45 }, recule('visage', 2.2))
const CROCHET = coup('Crochet lourd', 'main', { duree: 0.54, touche: 0.36, distance: 1.08, hauteur: 1.42, arret: 0.085, poids: 0.55 }, recule('côté', 2.2))
const FOIE = coup('Au foie', 'main', { duree: 0.54, touche: 0.36, distance: 1.18, hauteur: 0.98, arret: 0.085, poids: 0.55 }, recule('ventre', 2.8))
const COUDE = coup('Coup de coude', 'coude', { duree: 0.48, touche: 0.34, distance: 0.95, hauteur: 1.42, arret: 0.08, poids: 0.55 }, recule('tour', 2))
const REMONTANT = coup('Remontant', 'main', { duree: 0.54, touche: 0.36, distance: 1.02, hauteur: 1.35, arret: 0.09, poids: 0.65 }, recule('visage', 2.2))
const MARTEAU = coup('Marteau de poing', 'main', { duree: 0.58, touche: 0.4, distance: 1.2, hauteur: 1.5, arret: 0.1, poids: 0.7 }, recule('dessus', 3))
const TIBIA_BAS = coup('Tibia bas', 'pied', { duree: 0.54, touche: 0.36, distance: 1.08, hauteur: 0.5, arret: 0.08, poids: 0.55 }, recule('côté', 1.8))
const GENOU = coup('Genou au ventre', 'genou', { duree: 0.52, touche: 0.36, distance: 0.9, hauteur: 0.95, arret: 0.09, poids: 0.65 }, recule('ventre', 3))
const TIBIA_HAUT = coup('Tibia haut', 'pied', { duree: 0.6, touche: 0.4, distance: 1.06, hauteur: 1.3, arret: 0.09, poids: 0.65 }, recule('tour', 2.4))
const TALON = coup('Talon lourd', 'pied', { duree: 0.62, touche: 0.42, distance: 1.18, hauteur: 1.35, arret: 0.1, poids: 0.75 }, recule('dessus', 3))
/** La semelle en plein torse : elle passe à travers une garde. */
export const SEMELLE: Coup = { ...coup('Semelle', 'pied', { duree: 0.58, touche: 0.38, distance: 1.18, hauteur: 1.1, arret: 0.1, poids: 0.75 }, recule('fort', 4)), ouvre: true }

// Ceux qui finissent un enchaînement : elle y met tout son poids.
const GRANDE_DROITE = coup('Grande droite', 'main', { duree: 0.74, touche: 0.42, distance: 1.26, hauteur: 1.42, arret: 0.13, poids: 1 }, { genre: 'projette', plie: false, pousse: 10, monte: 3.6, vol: 'vrille' })
const DEUX_POINGS = coup('Deux poings', 'main', { duree: 0.76, touche: 0.44, distance: 1.12, hauteur: 1.4, arret: 0.14, poids: 1 }, { genre: 'fauche', pousse: 0.8 })
const BALAYETTE = coup('Balayette', 'pied', { duree: 0.72, touche: 0.42, distance: 1.12, hauteur: 0.25, arret: 0.12, poids: 0.9 }, { genre: 'fauche', pousse: 1.6 })
const GENOU_VOLE = coup('Genou vole', 'genou', { duree: 0.72, touche: 0.42, distance: 0.92, hauteur: 1.4, arret: 0.14, poids: 1 }, { genre: 'projette', plie: false, pousse: 6.5, monte: 6, vol: 'culbute' })

/**
 * Ses enchaînements : un par ligne, dans l'ordre où elle les prend. Le même rang se lit pour les deux touches, qu'il mélange comme il veut.
 * Le premier coup est toujours vif, et chacun pèse plus que celui d'avant. Le dernier finit l'autre.
 */
const ENCHAINEMENTS: readonly Readonly<Record<Attaque, readonly Coup[]>>[] = [
  { poings: [DROITE, CROCHET, FOIE, REMONTANT, GRANDE_DROITE], pieds: [TIBIA_BAS, GENOU, TIBIA_HAUT, TALON, BALAYETTE] },
  { poings: [FOIE, COUDE, DROITE, MARTEAU, DEUX_POINGS], pieds: [GENOU, TIBIA_HAUT, TIBIA_BAS, SEMELLE, GENOU_VOLE] },
  { poings: [CROCHET, DROITE, COUDE, REMONTANT, GRANDE_DROITE], pieds: [TIBIA_BAS, TIBIA_HAUT, GENOU, TALON, GENOU_VOLE] },
  { poings: [DROITE, FOIE, CROCHET, MARTEAU, DEUX_POINGS], pieds: [GENOU, TIBIA_BAS, SEMELLE, TIBIA_HAUT, BALAYETTE] },
]

/** Combien de coups dans un enchaînement, avec celui qui le finit. */
export const LONGUEUR = 5

/** Son coup à ce rang de cet enchaînement. */
export const leCoup = (enchainement: number, attaque: Attaque, rang: number): Coup => ENCHAINEMENTS[enchainement % ENCHAINEMENTS.length]![attaque][rang]!

/** Tous ses coups, une fois chacun. */
export const TOUS_LES_COUPS: readonly Coup[] = [...new Set([...ENCHAINEMENTS.flatMap(({ poings, pieds }) => [...poings, ...pieds]), SEMELLE])]

/** Ce qu'il fait à l'autre, du côté où elle le donne. */
export const effetDe = ({ effet }: Coup, aGauche: boolean): Effet => (effet.genre === 'encaisse' ? { ...effet, miroir: aGauche } : effet)

/** Celui qui le prend ne se relèvera pas. */
export const acheve = ({ effet }: Coup): boolean => effet.genre === 'projette' || effet.genre === 'fauche'
