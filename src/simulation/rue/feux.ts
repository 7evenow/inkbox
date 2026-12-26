/** Temps du vert, de l'orange, et du rouge partout avant que d'autres passent, en secondes. */
const [VERT, ORANGE, VIDE] = [9, 1.6, 1.4]
const UNE_RUE = VERT + ORANGE + VIDE
/** Les deux rues passent, puis toutes les voitures attendent : les piétons traversent de tous les côtés à la fois. */
const PIETONS = 11.5
const TOUR = 2 * UNE_RUE + PIETONS

/** `z` : la grande rue du carrefour. `x` : celle qui la coupe. */
export type Axe = 'x' | 'z'
export type Couleur = 'vert' | 'orange' | 'rouge'

/** Les feux du croisement : une rue, puis l'autre, puis les piétons. Ceux-ci ne croisent donc jamais une voiture qui tourne. */
export class Feux {
  /** `temps` : où il en est au départ. D'un carrefour à l'autre, ils ne changent pas tous ensemble. */
  constructor(private temps = 0) {
    this.temps %= TOUR
  }

  avancer(dt: number): void {
    this.temps = (this.temps + dt) % TOUR
  }

  couleur(axe: Axe): Couleur {
    const temps = axe === 'z' ? this.temps : this.temps - UNE_RUE
    if (temps < 0) return 'rouge'
    return temps < VERT ? 'vert' : temps < VERT + ORANGE ? 'orange' : 'rouge'
  }

  /** Un piéton peut-il s'engager ? Il lui faut ce temps pour arriver en face. */
  laissePasser(duree: number): boolean {
    return this.temps > 2 * UNE_RUE && TOUR - this.temps > duree
  }
}
