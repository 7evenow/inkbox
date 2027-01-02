/**
 * Triangle à distance : quatre combos de quatre tirs. Elle danse sur ses explosions, et le recul de chacun lance le suivant.
 * Dessins : `coups-poses/outils/danse.py` et `danses.py`, liés en un seul mouvement par `souple.py`, puis `pour_jeu.py`, qui donne aussi ces nombres. Après chaque explosion, le geste a le temps de vivre. Chaque tir part de la pose où finit celui d'avant.
 */
import { hasard } from '../../../../commun/maths'

/** Une petite explosion qui la lance : à quelle part du geste, et d'où. */
export interface Lance {
  readonly a: number
  readonly ou: 'piedG' | 'piedD' | 'mainG' | 'mainD'
}

/** Elle s'arrête au milieu, sur les mains ou en l'air : ce geste la remet sur ses pieds. */
export interface Sortie {
  readonly nom: string
  readonly duree: number
}

export interface TirDanse {
  readonly nom: string
  readonly duree: number
  /** L'explosion part à cette part du geste, de là : à sa gauche, devant elle, et au-dessus du sol, en mètres. */
  readonly touche: number
  readonly dOu: readonly [cote: number, devant: number, haut: number]
  readonly lances: readonly Lance[]
  /** Elle recule de tant, en mètres. */
  readonly recule: number
  /** Null : il finit sur ses pieds. */
  readonly sortie: Sortie | null
}

const tir = (nom: string, duree: number, touche: number, dOu: TirDanse['dOu'], pieds: readonly (readonly [number, string])[], paumes: readonly (readonly [number, string])[], sortie: number | null, recule = 0): TirDanse => ({
  ...{ nom, duree, touche, dOu, recule },
  lances: [...pieds.map(([a, cote]) => ({ a, ou: `pied${cote}` as Lance['ou'] })), ...paumes.map(([a, cote]) => ({ a, ou: `main${cote}` as Lance['ou'] }))].sort((un, autre) => un.a - autre.a),
  sortie: sortie === null ? null : { nom: `${nom} sortie`, duree: sortie },
})

export type Danse = readonly TirDanse[]
// Ses paumes la font tourner plus vite, entre l'appui et la vrille.
const SEC: Danse = [
  tir('Danse direct', 0.3667, 0.2727, [0.129, 0.928, 1.114], [[0.091, 'D']], [], null),
  tir('Danse demi-lune', 0.5, 0.3, [-0.325, 0.43, 1.343], [[0.067, 'G']], [], null),
  tir('Danse appui', 0.4, 0.3333, [-0.11, 0.767, 0.96], [[0.042, 'D']], [], 0.45),
  tir('Danse vrille', 0.8333, 0.46, [-0.261, 0.605, 1.545], [], [[0.153, 'G'], [0.261, 'D']], null),
]
const TOUPIE: Danse = [
  tir('Toupie revers', 0.4333, 0.3846, [0.029, 0.685, 1.266], [[0.077, 'D']], [], null),
  tir('Toupie fouette', 0.4, 0.3333, [0.314, 0.451, 1.427], [[0.042, 'D']], [], null),
  tir('Toupie talon', 0.4, 0.3333, [-0.007, 0.48, 1.451], [[0.042, 'G']], [], null),
  tir('Toupie hache', 0.7333, 0.4545, [-0.276, 0.671, 0.784], [[0.114, 'G'], [0.114, 'D']], [[0.25, 'D'], [0.364, 'G'], [0.364, 'D']], null),
]
const MAINS: Danse = [
  tir('Mains paumes', 0.3833, 0.4348, [-0.276, 0.747, 1.188], [[0.261, 'D']], [[0.435, 'G']], null),
  tir('Mains renverse', 0.4, 0.3333, [-0.123, 0.898, 1.05], [[0.042, 'D'], [0.083, 'G']], [], 0.5, 0.62),
  tir('Mains ciseaux', 0.4167, 0.36, [-0.235, 0.77, 0.951], [[0.12, 'D']], [], 0.5),
  tir('Mains ruade', 0.8333, 0.28, [0.136, 1.13, 0.7], [], [[0.8, 'G'], [0.8, 'D']], null),
]
const ENVOL: Danse = [
  tir('Envol genou', 0.4, 0.3333, [-0.126, 0.468, 1.191], [[0.167, 'G'], [0.167, 'D']], [[0.208, 'G'], [0.208, 'D']], 0.4333),
  tir('Envol tonneau', 0.6, 0.4167, [0.145, 0.725, 1.553], [], [[0.083, 'D'], [0.083, 'G'], [0.278, 'D']], 0.4333),
  tir('Envol salto', 0.4833, 0.4483, [-0.097, 0.702, 1.491], [], [[0.103, 'G'], [0.103, 'D']], 0.4333),
  tir('Envol marteau', 0.8, 0.4375, [0.094, 0.737, 0.85], [], [[0.083, 'G'], [0.083, 'D'], [0.354, 'G'], [0.354, 'D']], null),
]
export const DANSES: readonly Danse[] = [SEC, TOUPIE, MAINS, ENVOL]
export const TIRS_PAR_COMBO = 4
export const GESTES_DE_DANSE: readonly string[] = DANSES.flat().flatMap(({ nom, sortie }) => (sortie ? [nom, sortie.nom] : [nom]))

/** Ce tir-là part d'une pose où elle est sur ses pieds. */
export const debout = (danse: Danse, rang: number): boolean => rang === 0 || danse[rang - 1]!.sortie === null

/** Elle choisit son combo parmi ceux qui peuvent partir debout à ce rang : le moins donné, et jamais deux fois de suite le même. */
export class ChoixDeDanse {
  private readonly tirage = hasard(97)
  private readonly donnes = new Map<Danse, number>()
  private derniere: Danse | null = null

  /** `impose` : le numéro de celui que le joueur veut revoir, à partir de 1. À 0, elle choisit. */
  tirer(rang: number, impose: number): Danse {
    const possibles = DANSES.filter((une) => debout(une, rang))
    const voulue = DANSES[impose - 1]
    const note = (une: Danse) => (une === this.derniere ? 100 : 0) + (this.donnes.get(une) ?? 0) + this.tirage()
    const choisie = voulue && possibles.includes(voulue) ? voulue : possibles.map((une) => [une, note(une)] as const).reduce((a, b) => (b[1] < a[1] ? b : a))[0]
    this.donnes.set(choisie, (this.donnes.get(choisie) ?? 0) + 1)
    return (this.derniere = choisie)
  }
}
