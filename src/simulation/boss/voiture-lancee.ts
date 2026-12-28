/**
 * Une voiture que le boss soulève et jette sur le perso. En vol, on peut la lui renvoyer : voir `renvoyer` dans `combat.ts`.
 * Elle ne revient jamais : le toit n'en a que tant.
 */

/** Il la soulève en ce temps, à cette hauteur, puis elle vole ce temps-là. En secondes et en mètres. */
export const [LEVEE, HAUTEUR, VOL] = [0.45, 3, 0.75]
/** La touche compte à partir de ce temps de vol, en secondes. */
export const A_PRESSER_DES = 0.08
/** En plein vol, elle passe de tant au-dessus de la droite, en mètres. */
const CLOCHE = 0.8
/** Renvoyée, elle attend ce temps-là que l'explosion parte, puis met celui-ci à l'atteindre. En secondes. */
export const [ATTEND, RETOUR] = [0.2, 0.3]
/** Il reste au moins autant de voitures : celles de la fin. */
export const RESERVE = 3

interface Point {
  x: number
  y: number
  z: number
}

export class VoitureLancee {
  etat: 'levee' | 'vole' | 'renvoyee' = 'levee'
  /** Elle s'est écrasée : on ne la montre plus. */
  finie = false
  /** Depuis quand elle en est là, en secondes. */
  age = 0
  /** Où elle est, et de combien elle a tourné sur elle-même, en radians. */
  readonly ou: Point
  tour = 0
  /** Tenue par la scène de fin : son assiette, en radians, et `ou` est alors son milieu. */
  pose: { cap: number; tangage: number; roulis: number } | null = null
  private depuis: Point
  private vers: Point

  constructor(
    /** Laquelle, dans l'arène. */
    readonly rang: number,
    place: Readonly<Point>,
  ) {
    this.ou = { ...place }
    this.depuis = { ...place }
    this.vers = { ...place, y: place.y + HAUTEUR }
  }

  /** La touche compte. */
  get aPresser(): boolean {
    return this.etat === 'vole' && this.age >= A_PRESSER_DES
  }

  partir(vers: Readonly<Point>): void {
    this.passer('vole', vers)
  }

  renvoyer(vers: Readonly<Point>): void {
    this.passer('renvoyee', vers)
  }

  private passer(etat: 'vole' | 'renvoyee', vers: Readonly<Point>): void {
    this.etat = etat
    this.age = 0
    this.depuis = { ...this.ou }
    this.vers = { ...vers }
  }

  /** Vrai quand elle est arrivée. */
  avancer(dt: number): boolean {
    this.age += dt
    const { depuis, vers, ou, etat } = this
    const duree = etat === 'levee' ? LEVEE : etat === 'vole' ? VOL : RETOUR
    const fait = etat === 'renvoyee' ? this.age - ATTEND : this.age
    if (fait <= 0) return false
    const part = Math.min(1, fait / duree)
    const va = etat === 'levee' ? part * part * (3 - 2 * part) : part
    ou.x = depuis.x + (vers.x - depuis.x) * va
    ou.y = depuis.y + (vers.y - depuis.y) * va + (etat === 'vole' ? CLOCHE * 4 * part * (1 - part) : 0)
    ou.z = depuis.z + (vers.z - depuis.z) * va
    this.tour += dt * (etat === 'levee' ? 1.5 : etat === 'vole' ? 9 : 14)
    return part >= 1
  }
}
