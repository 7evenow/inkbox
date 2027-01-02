import { type Coup, coup, recule } from './coups'

/**
 * Son nouveau combat : une boxeuse thaï, haute sur ses appuis, les pieds rapprochés, les mains de chaque côté du visage.
 * Ses gestes viennent de Blender (`coups-poses/outils/les8.py` et `nouveaux.py`, puis `pour_jeu.py`, qui donne aussi ces nombres). Chacun a son côté.
 * Un coup va toujours d'une pose de passage à la suivante, la même pour tous les combos à ce rang : Triangle pourra partir de là.
 * Une petite explosion ne claque que pour lancer une jambe, un bond ou un très gros poing : ailleurs, elle aurait le feu aux talons en permanence.
 */
type Cote = 'G' | 'D'
type Claque = NonNullable<Coup['claques']>[number]
export const boxe = (cote: Cote, arme: number, monte: number, claques: readonly Claque[], un: Coup): Coup => ({ ...un, boxe: { cote, arme, monte }, claques })

const DIRECT = boxe('D', 0.17, 0.1, [], coup('Boxe direct', 'main', [0.3, 0.3889], [1, 1.4], [0.055, 0.5], recule('visage', 1.6)))
const TIBIA_BAS = boxe('D', 0.19, 0, [{ a: 0.05, ou: 'piedD', taille: 0.3 }], coup('Boxe tibia bas', 'pied', [0.35, 0.381], [0.96, 0.66], [0.06, 0.55], recule('côté', 1.5)))
/** Ses deux mains lui prennent la nuque, et le genou monte dedans. Il reste contre elle. */
const SAISIE = boxe('D', 0.19, 0.6, [], coup('Boxe saisie', 'genou', [0.35, 0.5238], [0.7, 1.04], [0.075, 0.6], recule('ventre', 0.3)))
/** Une explosion sous le pied d'appui la jette sur lui, le genou devant. */
const GENOU_SAUTE = boxe('D', 0.12, 0.7, [{ a: 0.13, ou: 'piedG', taille: 0.42 }], coup('Boxe genou saute', 'genou', [0.4333, 0.4231], [0.78, 1.4], [0.09, 0.8], recule('visage', 2.2)))

const COUDE = boxe('G', 0.17, 0.1, [], coup('Boxe coude', 'coude', [0.3, 0.3889], [0.8, 1.36], [0.07, 0.65], recule('tour', 1.6)))
const COUDE_RETOURNE = boxe('G', 0.15, 0.1, [], coup('Boxe coude retourne', 'coude', [0.3333, 0.45], [0.74, 1.36], [0.08, 0.7], recule('tour', 1.6)))
/** Elle change de pied d'un bond, et c'est l'explosion qui lance le genou. */
const GENOU = boxe('G', 0.21, 0.9, [{ a: 0.1, ou: 'piedG', taille: 0.3 }], coup('Boxe genou', 'genou', [0.3167, 0.4211], [0.72, 1.02], [0.07, 0.65], recule('ventre', 0.3)))

const UPPERCUT = boxe('D', 0.19, 2.5, [], coup('Boxe uppercut', 'main', [0.35, 0.381], [0.7, 1.45], [0.085, 0.8], recule('visage', 1.4)))
const TIBIA_HAUT = boxe('D', 0.18, 0.3, [{ a: 0.05, ou: 'piedD', taille: 0.34 }], coup('Boxe tibia haut', 'pied', [0.3667, 0.3636], [0.84, 1.4], [0.085, 0.8], recule('tour', 1.8)))
/** Le tibia bas, depuis le deuxième passage : ce pied-là se pose devant. */
const TIBIA_BAS_3: Coup = { ...TIBIA_BAS, nom: 'Boxe tibia bas 3' }

// Les derniers envoient l'autre au loin, chacun à sa façon.
const finit = (un: Coup): Coup => ({ ...un, suite: 0.72, grand: true })
/** Lancé par une explosion derrière le coude : il part tout droit, à plat. */
const GROS_POING = finit(boxe('G', 0.23, 0.1, [{ a: 0.2, ou: 'coudeG', taille: 0.45 }], coup('Boxe gros poing', 'main', [0.5833, 0.3143], [1.1, 1.28], [0.15, 1], { genre: 'projette', plie: true, pousse: 17, monte: 2.8, vol: 'culbute' })))
/** Une explosion au talon lance la jambe, elle tourne sur elle-même, et celui qu'elle envoie renverse les autres. */
const PIED_RETOURNE: Coup = { ...finit(boxe('G', 0.23, 0.25, [{ a: 0.24, ou: 'piedG', taille: 0.36 }], coup('Boxe pied retourne', 'pied', [0.5833, 0.3143], [0.92, 1.42], [0.15, 1], { genre: 'projette', plie: false, pousse: 14, monte: 3.6, vol: 'vrille' }))), renverse: true }
/** Elle le tire vers le bas, se ramasse, et tout son corps monte derrière le genou : il s'envole en cloche. */
const GENOU_NUQUE = finit(boxe('G', 0.26, 2, [{ a: 0.27, ou: 'piedD', taille: 0.42 }], coup('Boxe genou nuque', 'genou', [0.5667, 0.3824], [0.68, 1.3], [0.16, 1], { genre: 'projette', plie: true, pousse: 6, monte: 8, vol: 'culbute' })))
/** Elle saute, et retombe sur lui derrière son poing : il s'écrase au sol. */
const POING_PLONGEANT = finit(boxe('G', 0.32, -0.9, [{ a: 0.14, ou: 'piedD', taille: 0.4 }, { a: 0.33, ou: 'coudeG', taille: 0.45 }], coup('Boxe poing plongeant', 'main', [0.6167, 0.4054], [1.2, 1.25], [0.16, 1], { genre: 'projette', plie: false, pousse: 3, monte: -12 })))

/** Le même coup, à l'allure d'un combo. `duree` : tant de fois plus long. `suite` : là où le suivant peut partir ; plus tard, elle marque un temps. `tourne` : en le donnant, elle passe autour de lui, de tant de degrés. */
const allure = (un: Coup, duree: number, suite: number, tourne = 0): Coup => ({ ...un, duree: un.duree * duree, suite, boxe: { ...un.boxe!, tourne: (tourne * Math.PI) / 180 } })

export interface Combo {
  readonly nom: string
  readonly coups: readonly Coup[]
}

/** Ses quatre combos au sol : chacun a son caractère, son rythme et son déplacement, et se reconnaît dès le premier coup. */
export const COMBOS: readonly Combo[] = [
  // Trois coups d'un trait, sur place ; un temps ; et le gros poing.
  { nom: 'rafale', coups: [allure(DIRECT, 0.85, 0.6), allure(COUDE, 0.85, 0.6), allure(TIBIA_BAS_3, 0.85, 1), GROS_POING] },
  // De grands gestes réguliers, qui la font passer sur son côté. Plus loin, il la cacherait à la caméra.
  { nom: 'tournante', coups: [allure(TIBIA_BAS, 1.1, 0.75, 20), allure(COUDE_RETOURNE, 1.1, 0.78, 30), allure(TIBIA_HAUT, 1.15, 0.75, 25), allure(PIED_RETOURNE, 1, 0.72, 15)] },
  // Collée à lui : elle le tient, deux coups secs, et elle charge le dernier.
  { nom: 'corps à corps', coups: [allure(SAISIE, 1, 0.95), allure(GENOU, 0.85, 0.62), allure(UPPERCUT, 0.85, 0.72), allure(GENOU_NUQUE, 1.05, 0.72)] },
  // Elle quitte le sol, retombe sur lui, et repart plus haut encore.
  { nom: 'sautée', coups: [allure(GENOU_SAUTE, 1.05, 0.8), allure(COUDE, 1, 0.62), allure(UPPERCUT, 1, 0.75), allure(POING_PLONGEANT, 1.05, 0.72)] },
]
export const COUPS_PAR_COMBO = 4

/** Triangle conclut : il enfonce une garde, et le garder enfoncé ne le change pas en coup lourd. */
const conclut = (un: Coup): Coup => ({ ...un, suite: 0.72, ouvre: true, lourd: true })
/** Une explosion sous le talon, et elle part en salto arrière, la jambe le cueille au passage : il s'envole, et reste là-haut assez longtemps pour qu'elle l'y rejoigne. */
const TALON_QUI_MONTE = conclut(boxe('D', 0.17, 4, [{ a: 0.17, ou: 'piedD', taille: 0.55 }], coup('Boxe talon qui monte', 'pied', [0.6333, 0.2632], [0.66, 1.4], [0.1, 0.95], { genre: 'suspend', plie: false, pousse: 0.8, monte: 3.1, tourne: false })))
/** Les deux paumes sur sa poitrine, et tout explose à bout portant. */
const DEUX_PAUMES: Coup = { ...conclut(boxe('D', 0.17, 0.05, [], coup('Boxe deux paumes', 'main', [0.4833, 0.3103], [0.95, 1.2], [0.14, 1], { genre: 'projette', plie: true, pousse: 21, monte: 2.6, vol: 'culbute' }))), deux: true, grand: true, renverse: true, souffles: [{ a: 0.3103, genre: 'paumes' }] }
/** Elle tourne sur les mains, jambes ouvertes à hauteur de torse, une explosion à chaque pied qui passe : au premier tour il est pris dedans, au second tout ce qui est autour d'elle s'envole. */
const MOULIN: Coup = {
  ...conclut(boxe('G', 0.1, 0.4, ([[0.16, 'D'], [0.22, 'G'], [0.28, 'D'], [0.34, 'G'], [0.39, 'D'], [0.44, 'G']] as const).map(([a, pied]) => ({ a, ou: `pied${pied}` as const, taille: 0.5 })), coup('Boxe moulin', 'pied', [0.8667, 0.3846], [0.92, 1.2], [0.11, 1], { genre: 'projette', plie: false, pousse: 11, monte: 5, vol: 'vrille' }))),
  ...{ deux: true, grand: true, rayon: 2.6, avant: [{ a: 0.23 }] },
}
/** Carré gardé : elle se tasse, l'autre main explose contre le sol, et son poing monte sous le menton. Elle s'envole avec lui en tournant, et finit face à lui : Carré enchaîne aussitôt. */
export const UPPERCUT_QUI_MONTE: Coup = {
  ...conclut(boxe('D', 0.19, 4, [], coup('Boxe uppercut monte', 'main', [0.4667, 0.3571], [0.64, 1.5], [0.11, 0.95], { genre: 'suspend', plie: false, pousse: 0.5, monte: 2.3, tourne: false }))),
  ...{ suite: 0.8, enLAir: { dessus: 0, avec: true }, souffles: [{ a: 0.25, genre: 'redresse' }] },
}
/** Après un coup de son combo : vers le haut. Après deux : en face. Après trois : tout autour. */
export const TRIANGLES: readonly Coup[] = [TALON_QUI_MONTE, DEUX_PAUMES, MOULIN]

/** Les gestes dont ils ont besoin. */
export const GESTES_DE_BOXE: readonly string[] = [...new Set([...COMBOS.flatMap(({ coups }) => coups), ...TRIANGLES, UPPERCUT_QUI_MONTE].map(({ nom }) => nom))]
/** Sa garde vivante, qui va avec : elle rebondit d'un pied sur l'autre. */
export const GARDE_DE_BOXE = 'Boxe garde'
