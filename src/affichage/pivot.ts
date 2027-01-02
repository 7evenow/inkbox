import { angleCourt, borner, lisser, Ressort } from '../commun/maths'

/** Un corps suit un virage jusqu'à cette vitesse, en radians par seconde. Un demi-tour plus sec que ça, il le rattrape à cette vivacité : il pivote, il n'apparaît pas retourné. */
const [VIRE, PIVOTE] = [7.5, 20]

/** De combien un corps regarde encore ailleurs que son cap, en radians, quand le jeu le retourne plus vite qu'un pas. */
export class Pivot {
  /** Son cap sans jamais revenir à zéro, à quelle vitesse il tourne, et celui que son corps montre. */
  private entier = 0
  private tourne = 0
  private readonly vu = new Ressort()
  private avant: number | null = null

  /** `suit` : faux quand autre chose le tourne, et `reste` est alors ce qui le sépare déjà de son cap. */
  avancer(cap: number, suit: boolean, dt: number, reste = 0): number {
    const saute = this.avant === null ? 0 : angleCourt(cap - this.avant)
    this.avant = cap
    this.entier += saute
    if (!suit || dt <= 0) {
      this.tourne = 0
      this.vu.poser(this.entier + reste)
      return reste
    }
    this.tourne = lisser(this.tourne, borner(saute / dt, -VIRE, VIRE), 40, dt)
    return borner(this.vu.avancer(this.entier, PIVOTE, dt, this.tourne) - this.entier, -Math.PI, Math.PI)
  }
}
