import type { Lampe } from '../ville/elements'

/** Temps que met une lampe à s'allumer, et à s'éteindre pour laisser sa place, en secondes. */
const [ALLUMER, ETEINDRE] = [0.6, 0.3]
/** Une lampe allumée garde sa place, sauf contre une autre qui compte bien plus : sinon elles clignoteraient. */
const PRIORITE = 1.35
/** Les places ne sont revues que si l'œil a bougé de tant, et tout change d'un coup s'il a sauté de tant. En mètres. */
const [REVOIR, SAUT] = [2, 40]

type Point = { readonly x: number; readonly y: number; readonly z: number }

/** Ce qu'une lampe apporte à l'image, vue d'ici : sa force, et la grandeur de ce qu'elle éclaire. */
const utilite = ({ x, y, z, force, portee }: Lampe, oeil: Point): number =>
  (force * portee * portee) / ((x - oeil.x) ** 2 + (y - oeil.y) ** 2 + (z - oeil.z) ** 2 + 200)

/**
 * Une ville a des milliers de lampes, et la carte graphique n'en éclaire que quelques-unes à la fois.
 * Celles qui comptent le plus prennent les places. Quand il avance, les autres leur succèdent en douceur.
 * S'il y a assez de places pour toutes, rien ne change jamais.
 */
export class Places {
  /** La lampe de chaque place, et de 0 à 1, combien elle est allumée. */
  readonly lampes: number[]
  readonly allumage: number[]
  /** Il vient d'arriver ailleurs : tout est à refaire dans cette image. */
  dUnCoup = false
  private voulues: ReadonlySet<number> = new Set()
  private readonly vu = { x: Infinity, y: Infinity, z: Infinity }

  constructor(
    readonly fixes: readonly Lampe[],
    nombre: number,
  ) {
    this.lampes = fixes.slice(0, nombre).map((_, i) => i)
    this.allumage = this.lampes.map(() => 1)
  }

  /** Rend les places qui viennent de changer de lampe. `prete` : son ombre est dessinée, elle peut s'allumer. */
  avancer(oeil: Point, duree: number, prete: (place: number) => boolean): number[] {
    this.dUnCoup = false
    if (this.fixes.length === this.lampes.length) return []
    const parcouru = Math.hypot(oeil.x - this.vu.x, oeil.y - this.vu.y, oeil.z - this.vu.z)
    this.dUnCoup = parcouru > SAUT
    if (parcouru > REVOIR) {
      Object.assign(this.vu, { x: oeil.x, y: oeil.y, z: oeil.z })
      this.voulues = this.choisir(oeil)
    }

    const placees = new Set(this.lampes)
    const attendent = [...this.voulues].filter((n) => !placees.has(n))
    const changees: number[] = []
    this.lampes.forEach((n, place) => {
      const voulue = this.voulues.has(n)
      const vers = voulue ? (prete(place) ? 1 / ALLUMER : 0) : -1 / ETEINDRE
      this.allumage[place] = Math.min(1, Math.max(0, this.allumage[place]! + vers * duree))
      if (voulue || (this.allumage[place]! > 0 && !this.dUnCoup) || !attendent.length) return
      this.lampes[place] = attendent.shift()!
      this.allumage[place] = 0
      changees.push(place)
    })
    if (this.dUnCoup) this.allumage.fill(1)
    return changees
  }

  /** Les lampes les plus utiles, de la plus à la moins. */
  private choisir(oeil: Point): ReadonlySet<number> {
    const placees = new Set(this.lampes)
    const notes = this.fixes.map((lampe, n) => ({ n, note: utilite(lampe, oeil) * (placees.has(n) ? PRIORITE : 1) }))
    return new Set(notes.sort((a, b) => b.note - a.note).slice(0, this.lampes.length).map(({ n }) => n))
  }
}
