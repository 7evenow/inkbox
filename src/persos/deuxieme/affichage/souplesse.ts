import { type Brin, Brins } from '../../../affichage/brins'
import type { Perso } from '../../../affichage/perso'
import { Coudes } from './coudes'

/** Le bas de sa veste, devant puis dans le dos : chacun s'écarte d'elle de son côté, et ne lui rentre jamais dedans. */
const VESTE: readonly Brin[] = (['devant', 'dos'] as const).map((ou) => ({
  os: [[`ourlet${ou}`, 0.42]],
  dernier: 0.195,
  ressort: 140,
  mollit: 1,
  calme: 7.5,
  air: 1.6,
  pese: 6,
  flotte: 0,
  dehors: [0, 0, ou === 'devant' ? 1 : -1],
  glisse: 0.16,
}))
/** Ses cheveux du milieu : la nuque, la frange, et l'épi. Ils ne rentrent jamais dans sa tête. */
const CHEVEUX: readonly Brin[] = [
  { os: [['arriere', 0.25]], dernier: 0.2, ressort: 260, mollit: 1, calme: 10, air: 1.6, pese: 4, flotte: 0, dehors: [0, 0, -1], brise: 5 },
  { os: [['frange', 0.12]], dernier: 0.09, ressort: 340, mollit: 1, calme: 12, air: 1.5, pese: 3, flotte: 0, dehors: [0, 0, 1], brise: 3 },
  { os: [['epi', 0.35]], dernier: 0.08, ressort: 220, mollit: 1, calme: 7, air: 1.4, pese: 0, flotte: 2, brise: 7 },
]
/** Ce qu'elle a de souple des deux côtés. `dehors` : vu du côté gauche. */
const PAIRES: readonly Brin[] = [
  // Ses macarons tiennent bien à sa tête ; les mèches qui en sortent bougent comme des flammes.
  { os: [['macaron', 0.14], ['flamme', 0.42]], dernier: 0.094, ressort: 620, mollit: 0.45, calme: 13, air: 1.2, pese: 5, flotte: 6, brise: 15 },
  // Les mèches qui tombent de chaque côté du visage.
  { os: [['cote', 0.22]], dernier: 0.14, ressort: 300, mollit: 1, calme: 11, air: 1.6, pese: 4, flotte: 0, dehors: [1, 0, 0], brise: 6 },
  // Les pans de sa ceinture, posés sur le pantalon.
  { os: [['pan1', 0.3], ['pan2', 0.55]], dernier: 0.158, ressort: 130, mollit: 0.8, calme: 9, air: 2.2, pese: 6, flotte: 0, dehors: [1, 0, 0] },
  // Le bord de ses manches.
  { os: [['cloche', 0.4]], dernier: 0.14, ressort: 240, mollit: 1, calme: 11, air: 2, pese: 5, flotte: 0 },
  // Les deux cordons de son col.
  { os: [['lien', 0.8]], dernier: 0.065, ressort: 150, mollit: 1, calme: 4.5, air: 1.5, pese: 9, flotte: 0, dehors: [0, 0, 1] },
]

/** Fait vivre sur elle ce que le premier perso n'a pas : ses étoffes et ses mèches, et des coudes qui n'entrent pas dans sa veste. */
export class Souplesse {
  private readonly coudes: Coudes
  private readonly brins: Brins

  /** À créer tant qu'elle est au repos. */
  constructor(perso: Perso) {
    this.coudes = new Coudes(perso)
    const paires = (['G', 'D'] as const).flatMap((cote) =>
      PAIRES.map((brin): Brin => {
        const os = brin.os.map(([nom, plie]) => [nom + cote, plie] as const)
        if (!brin.dehors) return { ...brin, os }
        const [x, y, z] = brin.dehors
        return { ...brin, os, dehors: [cote === 'G' ? x : -x, y, z] }
      }),
    )
    this.brins = new Brins(perso, [...VESTE, ...paires, ...CHEVEUX])
  }

  /** À appeler une fois sa pose choisie. */
  avancer(dt: number): void {
    this.coudes.ecarter()
    this.brins.avancer(dt)
  }

  /** Elle n'est plus là, ou elle prend la pose de son dessin. */
  oublier(): void {
    this.brins.oublier()
  }
}
