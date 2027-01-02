/**
 * Triangle gardé, à n'importe quel moment d'un combo : elle tourne de plus en plus vite sur ses petites explosions, et c'est un pied qui tire, sans que le tour s'arrête.
 * Dessins : `coups-poses/outils/charges_pieds.py`, puis `pour_jeu.py`, qui donne aussi ces nombres. Un geste d'entrée par pose d'où elle peut partir, un tour qu'elle répète, et le tir, qui part de la fin d'un tour.
 */
import type { Lance, TirDanse } from './danses'

export interface Morceau {
  readonly nom: string
  readonly duree: number
  readonly lances: readonly Lance[]
}

export interface Charge {
  readonly entree: Morceau
  readonly tour: Morceau
  readonly tir: Morceau & Pick<TirDanse, 'touche' | 'dOu'>
  /** Le pied qui tire. */
  readonly pied: Lance['ou']
}

const morceau = (nom: string, duree: number, pieds: readonly (readonly [number, string])[], paumes: readonly (readonly [number, string])[]): Morceau => ({
  ...{ nom, duree },
  lances: [...pieds.map(([a, cote]) => ({ a, ou: `pied${cote}` as Lance['ou'] })), ...paumes.map(([a, cote]) => ({ a, ou: `main${cote}` as Lance['ou'] }))].sort((un, autre) => un.a - autre.a),
})

//CHIFFRES
const DEBOUT_A_GAUCHE: Omit<Charge, 'entree'> = {
  tour: morceau('Charge debout gauche tour', 0.3, [], [[0.333, 'D']]),
  tir: { ...morceau('Charge debout gauche tir', 0.65, [], []), touche: 0.3077, dOu: [-0.07, 0.758, 1.399] },
  pied: 'piedG',
}
const DEBOUT_A_DROITE: Omit<Charge, 'entree'> = {
  tour: morceau('Charge debout droite tour', 0.3, [], [[0.333, 'G']]),
  tir: { ...morceau('Charge debout droite tir', 0.65, [], []), touche: 0.3077, dOu: [0.07, 0.758, 1.399] },
  pied: 'piedD',
}
const MAINS_A_GAUCHE: Omit<Charge, 'entree'> = {
  tour: morceau('Charge mains gauche tour', 0.3, [[0.167, 'G']], []),
  tir: { ...morceau('Charge mains gauche tir', 0.8833, [[0.019, 'G']], []), touche: 0.2264, dOu: [-0.04, 0.898, 0.895] },
  pied: 'piedD',
}
const MAINS_A_DROITE: Omit<Charge, 'entree'> = {
  tour: morceau('Charge mains droite tour', 0.3, [[0.167, 'D']], []),
  tir: { ...morceau('Charge mains droite tir', 0.8833, [[0.019, 'D']], []), touche: 0.2264, dOu: [0.04, 0.898, 0.895] },
  pied: 'piedG',
}
const EN_BOULE: Omit<Charge, 'entree'> = {
  tour: morceau('Charge air tour', 0.3, [], [[0.222, 'G'], [0.222, 'D']]),
  tir: { ...morceau('Charge air tir', 0.65, [], [[0.051, 'G'], [0.051, 'D']]), touche: 0.3077, dOu: [-0.096, 0.761, 1.239] },
  pied: 'piedD',
}
const DE_LA_GARDE: Charge = { entree: morceau('Charge garde', 0.3333, [[0.3, 'G'], [0.3, 'D']], []), ...DEBOUT_A_GAUCHE }
const DEPUIS: Readonly<Record<string, Charge>> = {
  'Toupie revers': { entree: morceau('Toupie revers charge', 0.3333, [[0.3, 'G'], [0.3, 'D']], []), ...DEBOUT_A_GAUCHE },
  'Toupie fouette': { entree: morceau('Toupie fouette charge', 0.25, [[0.4, 'G'], [0.4, 'D']], []), ...DEBOUT_A_GAUCHE },
  'Toupie talon': { entree: morceau('Toupie talon charge', 0.3333, [[0.3, 'G'], [0.3, 'D']], []), ...DEBOUT_A_GAUCHE },
  'Mains paumes': { entree: morceau('Mains paumes charge', 0.3333, [[0.3, 'G'], [0.3, 'D']], []), ...DEBOUT_A_GAUCHE },
  'Danse direct': { entree: morceau('Danse direct charge', 0.25, [[0.4, 'G'], [0.4, 'D']], []), ...DEBOUT_A_DROITE },
  'Danse demi-lune': { entree: morceau('Danse demi-lune charge', 0.25, [[0.4, 'G'], [0.4, 'D']], []), ...DEBOUT_A_DROITE },
  'Mains renverse': { entree: morceau('Mains renverse charge', 0.2667, [[0.25, 'D'], [0.25, 'G']], []), ...MAINS_A_GAUCHE },
  'Mains ciseaux': { entree: morceau('Mains ciseaux charge', 0.2667, [[0.25, 'D'], [0.25, 'G']], []), ...MAINS_A_GAUCHE },
  'Danse appui': { entree: morceau('Danse appui charge', 0.2667, [[0.25, 'D'], [0.25, 'G']], []), ...MAINS_A_DROITE },
  'Envol genou': { entree: morceau('Envol genou charge', 0.3, [], [[0.333, 'G'], [0.333, 'D']]), ...EN_BOULE },
  'Envol tonneau': { entree: morceau('Envol tonneau charge', 0.3, [], [[0.333, 'G'], [0.333, 'D']]), ...EN_BOULE },
  'Envol salto': { entree: morceau('Envol salto charge', 0.3, [], [[0.333, 'G'], [0.333, 'D']]), ...EN_BOULE },
}
const DE_L_AIR = DEPUIS['Envol salto']!
/** La pose où elle est à la fin de ce tir-là. Ailleurs, elle part de sa garde, ou de l'air. */
export const charger = (apres: string | null, enLAir: boolean): Charge => (enLAir ? DE_L_AIR : (apres !== null && DEPUIS[apres]) || DE_LA_GARDE)
export const GESTES_DE_CHARGE: readonly string[] = [...new Set([DE_LA_GARDE, ...Object.values(DEPUIS)].flatMap(({ entree, tour, tir }) => [entree.nom, tour.nom, tir.nom]))]
